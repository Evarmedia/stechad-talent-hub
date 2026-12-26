import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import api from '@stechad/platform-client/apiService';
import { notify } from '@stechad/ui/sonner';
import type { ApplicationDetail } from './PayrollApplication';
import type { WalletRow } from './PayrollWallets';
import PlatformPayroll from './PlatformPayroll';
import PlatformWorkspace from './PlatformWorkspace';
import type { PlatformIdentity } from './PlatformApp';

const id = '11111111-1111-4111-8111-111111111111', organization = { organization_id: '22222222-2222-4222-8222-222222222222', name: 'Lantern Foods', slug: 'lantern', status: 'active' };
type Sent = { method: string; path: string; body?: Record<string, unknown>; params?: Record<string, unknown> };
let detail: ApplicationDetail, wallets: WalletRow[], sent: Sent[], enabled: boolean, total: number, fail: (request: Sent) => { status: number; code: string; message: string } | undefined, answer: (request: Sent) => unknown;
const wallet = (changes: Partial<WalletRow> = {}): WalletRow => ({ organization, status: 'active', external_ref: 'stechad-22222222', bank_name: 'Fairmoney MFB', account_last4: '4471', tier: 'TIER_3', restricted: false, opened_at: '2026-12-22T09:00:00Z', frozen_at: null, freeze_reason: null, bank_side_pending: false, legal_name: 'Lantern Foods Limited', withdrawal_account: { bank_name: 'GTBank', account_number: '0123456789', account_name: 'LANTERN FOODS LTD', name_differs: false }, ...changes });
const row = () => { const { id, organization, status, legal_name, expected_payroll_minor, submitted_at, decided_at, approval_unfinished } = detail; return { id, organization, status, legal_name, expected_payroll_minor, submitted_at, decided_at, approval_unfinished }; };

beforeEach(() => {
  api.setToken('reviewer'); sent = []; enabled = true; total = 1; fail = () => undefined; answer = () => undefined; wallets = [];
  window.history.replaceState({}, '', '/platform-admin.html?view=payroll');
  detail = {
    id, revision: 7, organization, status: 'submitted', legal_name: 'Lantern Foods Limited', expected_payroll_minor: 450000000, submitted_at: '2026-12-24T09:00:00Z', decided_at: null, approval_unfinished: false,
    company: { legal_name: 'Lantern Foods Limited', rc_number: 'RC1234567', tin: '12345678-0001', address: '4 Marina Road\nLagos', expected_payroll_minor: 450000000 },
    director: { first_name: 'Ada', last_name: 'Obi', phone: '08030000000', email: 'ada@lantern.example', date_of_birth: '1985-01-31', bvn: { set: true, last4: '4321' }, nin: { set: true, last4: '8765' }, consent: true },
    withdrawal_account: { bank_code: '058', bank_name: 'GTBank', account_number: '0123456789', account_name: 'LANTERN FOODS LTD', name_differs: false },
    documents: [{ id: 'doc-cac', kind: 'cac_certificate', type: 'application/pdf', size_bytes: 1258291, uploaded_at: '2026-12-23T09:00:00Z' }, { id: 'doc-address', kind: 'proof_of_address', type: 'image/png', size_bytes: 204800, uploaded_at: '2026-12-23T09:00:00Z' }, { id: 'doc-id', kind: 'director_id', type: 'image/jpeg', size_bytes: 204800, uploaded_at: '2026-12-23T09:00:00Z' }],
    submitted_by: { name: 'Ada Obi', email: 'ada@lantern.example' }, terms: { version: 1, accepted_at: '2026-12-24T09:00:00Z' }, paid_plan: true, decided_by: null, rejection_reason: null, problem: null, wallet: null,
  };
  api.api.defaults.adapter = async config => {
    const path = `${config.url}`.replace(/^\/?platform\/payroll\/?/, ''), request: Sent = { method: config.method!, path, body: config.data && JSON.parse(config.data), params: config.params };
    sent.push(request);
    const problem = fail(request);
    if (problem) throw { config, response: { status: problem.status, data: { success: false, code: problem.code, message: problem.message } } };
    const data = answer(request) ?? (path === '' ? { enabled, updated_at: null, updated_by: null, provider: { configured: true, environment: 'live' } }
      : path === 'applications' ? { applications: request.params?.status === detail.status ? [row()] : [], total: request.params?.status === detail.status ? total : 0, counts: { submitted: 1, approved: 4, rejected: 2 } }
        : path === 'wallets' ? (found => ({ wallets: found, total: found.length }))(wallets.filter(({ status }) => !request.params?.status || status === request.params.status)) : path === `applications/${id}` ? detail : undefined);
    return { config, data: { success: true, data: structuredClone(data) }, status: 200, statusText: 'OK', headers: {} } as never;
  };
});
afterEach(() => vi.restoreAllMocks());

const manage = ['platform.payroll.read', 'platform.payroll.manage'];
const show = (permissions = manage, onAuthorizationChanged = () => {}) => render(<PlatformPayroll identity={{ permissions } as unknown as PlatformIdentity} onAuthorizationChanged={onAuthorizationChanged} />);
const open = async (permissions = manage) => { show(permissions); fireEvent.click(await screen.findByRole('button', { name: /^(Review|Open) Lantern Foods Limited$/ })); await screen.findByRole('heading', { name: 'Company' }); };
const posts = () => sent.filter(request => request.method === 'post').map(({ path, body }) => ({ path, body }));
// A real press focuses the button first, which is where focus must come back to.
const press = (button: HTMLElement) => { button.focus(); fireEvent.click(button); };
const list = (name: string) => screen.findByRole('list', { name });

it('lists waiting applications first and filters with counts', async () => {
  detail.approval_unfinished = true; show();
  const rows = await list('Wallet applications');
  expect(rows).toHaveTextContent('Lantern Foods Limited'); expect(rows).toHaveTextContent('Approval not finished'); expect(rows).toHaveTextContent('₦4,500,000.00');
  expect(sent.find(request => request.path === 'applications')!.params).toEqual({ status: 'submitted', page: 1, size: 25 });
  const filter = screen.getByRole('group', { name: 'Show wallet applications' });
  expect(within(filter).getByRole('button', { name: 'Waiting (1)' })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(within(filter).getByRole('button', { name: 'Rejected (2)' }));
  expect(await screen.findByText('No application has been rejected.')).toBeInTheDocument();
  expect(screen.queryByRole('list', { name: 'Wallet applications' })).not.toBeInTheDocument();
});
it('pages, and steps back when the last page empties', async () => {
  total = 26; show();
  await list('Wallet applications');
  fireEvent.click(await screen.findByRole('button', { name: 'Next page' }));
  await waitFor(() => expect(screen.getByText('26 in all · Page 2 of 2')).toBeInTheDocument());
  await list('Wallet applications'); total = 25;
  fireEvent.click(screen.getByRole('button', { name: 'Review Lantern Foods Limited' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Back to Payroll' }));
  await waitFor(() => expect(sent.filter(request => request.path === 'applications').at(-1)!.params).toMatchObject({ page: 1 }));
  expect(await list('Wallet applications')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Next page' })).not.toBeInTheDocument();
});
it('shows a failed list with a way to try again', async () => {
  fail = request => request.path === 'applications' ? { status: 500, code: 'SERVER_ERROR', message: 'Server unavailable' } : undefined;
  show();
  expect(await screen.findByRole('alert')).toHaveTextContent('Server unavailable');
  fail = () => undefined; fireEvent.click(within(screen.getByRole('alert')).getByRole('button', { name: 'Try again' }));
  expect(await list('Wallet applications')).toBeInTheDocument();
});

it('opens one application with everything to compare, and goes back to the list', async () => {
  await open();
  expect(screen.getByRole('heading', { level: 1, name: 'Lantern Foods Limited' })).toHaveFocus();
  expect(window.location.search).toBe(`?view=payroll&application=${id}`);
  const company = screen.getByRole('region', { name: 'Company' }), director = screen.getByRole('region', { name: 'Director' });
  expect(company).toHaveTextContent('RC1234567'); expect(company).toHaveTextContent('PDF, 1.2 MB. Check the legal name and RC number.');
  expect(director).toHaveTextContent(/January.*1985/); expect(director).toHaveTextContent('Ends in 4321'); expect(director).toHaveTextContent('Ends in 8765');
  expect(screen.getByRole('region', { name: 'Company bank account' })).toHaveTextContent('0123456789');
  expect(screen.queryByRole('list', { name: 'Look at these first' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Back to Payroll' }));
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Wallet applications' })).toHaveFocus());
  expect(window.location.search).toBe('?view=payroll');
});
it('opens the application an email links to, inside the console', async () => {
  window.history.replaceState({}, '', `/platform-admin.html?view=payroll&application=${id}`);
  render(<PlatformWorkspace identity={{ permissions: [...manage, 'platform.ai.read'] } as unknown as PlatformIdentity} onAuthorizationChanged={() => {}} />);
  expect(await screen.findByRole('heading', { level: 1, name: 'Lantern Foods Limited' })).toBeInTheDocument();
  expect(window.location.search).toBe(`?view=payroll&application=${id}`);
});
it('goes back to the lists from an application with the Payroll tab', async () => {
  window.history.replaceState({}, '', `/platform-admin.html?view=payroll&application=${id}`);
  render(<PlatformWorkspace identity={{ permissions: manage } as unknown as PlatformIdentity} onAuthorizationChanged={() => {}} />);
  await screen.findByRole('heading', { level: 1, name: 'Lantern Foods Limited' });
  fireEvent.click(screen.getByRole('link', { name: 'Payroll' }));
  expect(await list('Wallet applications')).toBeInTheDocument(); expect(window.location.search).toBe('?view=payroll');
});
it('says so when an application was taken back', async () => {
  window.history.replaceState({}, '', `/platform-admin.html?view=payroll&application=${id}`);
  fail = request => request.path.startsWith('applications/') ? { status: 404, code: 'PAYROLL_APPLICATION_NOT_FOUND', message: 'Application not found' } : undefined;
  show();
  expect(await screen.findByRole('alert')).toHaveTextContent('The organization may have taken it back to change it');
  expect(screen.getByRole('button', { name: 'Back to Payroll' })).toBeInTheDocument();
});
it("warns when the bank has another name for the account, and shows Fairsure's refusal as it is", async () => {
  detail.withdrawal_account = { ...detail.withdrawal_account!, account_name: 'ADA OBI', name_differs: true };
  detail.problem = 'Fairsure already has a wallet opened with another director. Ask Fairsure to remove it, then approve again.';
  await open();
  const warnings = await list('Look at these first');
  expect(warnings).toHaveTextContent('The bank says ADA OBI. The legal name is Lantern Foods Limited.');
  expect(warnings).toHaveTextContent(detail.problem);
});
it('lets viewers read but not open documents or decide', async () => {
  await open(['platform.payroll.read']);
  expect(screen.getByText(/not open its documents or decide/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /in a new tab/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument(); expect(screen.queryByRole('button', { name: 'Reject' })).not.toBeInTheDocument();
});

it('opens a document in its own tab and keeps its link out of the page', async () => {
  await open();
  const tab = { opener: window, location: { href: '' }, close: vi.fn() }, opened = vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
  answer = request => request.path.includes('/documents/') ? { url: 'https://files.example/signed?secret', type: 'application/pdf', expires_in: 60 } : undefined;
  fireEvent.click(screen.getByRole('button', { name: 'Open CAC certificate in a new tab' }));
  expect(opened).toHaveBeenCalledWith('', '_blank');
  await waitFor(() => expect(tab.location.href).toBe('https://files.example/signed?secret'));
  expect(tab.opener).toBeNull(); expect(sent.at(-1)!.path).toBe(`applications/${id}/documents/doc-cac`);
  expect(document.body.innerHTML).not.toContain('files.example'); expect(window.location.href).not.toContain('files.example');
});
it('says why a document did not open', async () => {
  await open();
  const opened = vi.spyOn(window, 'open').mockReturnValue(null);
  fireEvent.click(screen.getByRole('button', { name: 'Open Proof of address in a new tab' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Your browser blocked the new tab');
  expect(sent.some(request => request.path.includes('/documents/'))).toBe(false); // nothing audited for a tab that never opened
  const tab = { opener: window, location: { href: '' }, close: vi.fn() }; opened.mockReturnValue(tab as unknown as Window);
  fail = request => request.path.includes('/documents/') ? { status: 404, code: 'PAYROLL_DOCUMENT_NOT_FOUND', message: 'Document not found' } : undefined;
  fireEvent.click(screen.getByRole('button', { name: 'Open Proof of address in a new tab' }));
  expect(await screen.findByText('Document not found')).toBeInTheDocument(); expect(tab.close).toHaveBeenCalled();
});
it('loads the application again when a document was replaced since', async () => {
  await open();
  vi.spyOn(window, 'open').mockReturnValue({ opener: window, location: { href: '' }, close: vi.fn() } as unknown as Window);
  fail = request => request.path.endsWith('/doc-cac') ? { status: 404, code: 'PAYROLL_DOCUMENT_NOT_FOUND', message: 'Document not found' } : undefined;
  detail = { ...detail, revision: 9, documents: [{ ...detail.documents[0], id: 'doc-new', type: 'image/png' }, ...detail.documents.slice(1)] };
  fireEvent.click(screen.getByRole('button', { name: 'Open CAC certificate in a new tab' }));
  expect(await screen.findByText('This application changed since you opened it')).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Company' })).toHaveTextContent('PNG, 1.2 MB. Check the legal name and RC number.');
});

it('approves with the revision on screen after saying a real wallet opens', async () => {
  await open();
  answer = request => request.method === 'post' ? (detail = { ...detail, revision: 8, status: 'approved', decided_at: '2026-12-26T09:00:00Z', decided_by: { name: 'Samira Bello', email: 'samira@stechad.example' }, wallet: wallet() }) : undefined;
  press(screen.getByRole('button', { name: 'Approve' }));
  const dialog = await screen.findByRole('alertdialog', { name: 'Open a wallet for Lantern Foods' });
  expect(dialog).toHaveTextContent('This opens a real wallet at Fairsure'); expect(posts()).toEqual([]);
  fireEvent.click(within(dialog).getByRole('button', { name: 'Approve and open the wallet' }));
  expect(await screen.findByRole('region', { name: 'Approved' })).toHaveTextContent('Fairmoney MFB ending 4471');
  expect(posts()).toEqual([{ path: `applications/${id}/approve`, body: { revision: 7 } }]);
  await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveFocus());
  expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
});
it('rejects only with a reason, which goes to the organization', async () => {
  await open();
  answer = request => request.method === 'post' ? (detail = { ...detail, revision: 8, status: 'rejected', decided_at: '2026-12-26T09:00:00Z', rejection_reason: 'The RC number is wrong.' }) : undefined;
  press(screen.getByRole('button', { name: 'Reject' }));
  const dialog = await screen.findByRole('alertdialog', { name: "Reject Lantern Foods's application" });
  expect(dialog).toHaveTextContent('gets it by email'); expect(dialog).toHaveTextContent('any number of 10 digits or more is hidden');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Reject and send the reason' }));
  expect(within(dialog).getByRole('alert')).toHaveTextContent('Say what the organization has to correct.'); expect(posts()).toEqual([]);
  fireEvent.change(within(dialog).getByLabelText('Reason'), { target: { value: 'The RC number is wrong.' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Reject and send the reason' }));
  expect(await screen.findByRole('region', { name: 'Rejected' })).toHaveTextContent('The RC number is wrong.');
  expect(posts()).toEqual([{ path: `applications/${id}/reject`, body: { revision: 7, reason: 'The RC number is wrong.' } }]);
});
it('makes the reviewer look again when the application changed since it was opened', async () => {
  await open();
  detail = { ...detail, revision: 9, company: { ...detail.company, rc_number: 'RC7654321' } };
  fail = request => request.method === 'post' && request.body?.revision !== 9 ? { status: 409, code: 'PAYROLL_CHANGED', message: 'This was changed since you opened it.' } : undefined;
  press(screen.getByRole('button', { name: 'Reject' }));
  const dialog = await screen.findByRole('alertdialog');
  fireEvent.change(within(dialog).getByLabelText('Reason'), { target: { value: 'The RC number is wrong.' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Reject and send the reason' }));
  expect(await screen.findByText('RC7654321')).toBeInTheDocument();
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent('This application changed since you opened it'); expect(screen.getByRole('alert')).toHaveTextContent('Your reason was not sent: “The RC number is wrong.”');
  await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveFocus());
  answer = request => request.method === 'post' ? (detail = { ...detail, status: 'approved', decided_at: '2026-12-26T09:00:00Z', wallet: wallet() }) : undefined;
  press(screen.getByRole('button', { name: 'Approve' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Approve and open the wallet' }));
  await screen.findByRole('region', { name: 'Approved' });
  expect(posts().at(-1)!.body).toEqual({ revision: 9 }); expect(screen.queryByText(/changed since you opened it/)).not.toBeInTheDocument();
});
it('keeps the typed reason when the application was taken back before it could be rejected', async () => {
  await open();
  fail = request => request.path.startsWith('applications/') ? { status: 404, code: 'PAYROLL_APPLICATION_NOT_FOUND', message: 'Application not found' } : undefined;
  press(screen.getByRole('button', { name: 'Reject' }));
  const dialog = await screen.findByRole('alertdialog');
  fireEvent.change(within(dialog).getByLabelText('Reason'), { target: { value: 'The RC number is wrong.' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Reject and send the reason' }));
  expect(await screen.findByText(/may have taken it back to change it/)).toBeInTheDocument();
  expect(screen.getByText('Your reason was not sent: “The RC number is wrong.”')).toBeInTheDocument(); expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
});
it('notices a change behind a decision that failed for another reason', async () => {
  await open();
  fail = request => request.method === 'post' ? { status: 502, code: 'PAYROLL_WALLET_UNCONFIRMED', message: 'Fairsure gave no clear answer.' } : undefined;
  detail = { ...detail, revision: 9, company: { ...detail.company, rc_number: 'RC7654321' } };
  press(screen.getByRole('button', { name: 'Approve' }));
  const dialog = await screen.findByRole('alertdialog'); fireEvent.click(within(dialog).getByRole('button', { name: 'Approve and open the wallet' }));
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('no clear answer'); fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  expect(await screen.findByText('This application changed since you opened it')).toBeInTheDocument(); expect(screen.getByText('RC7654321')).toBeInTheDocument();
});
it.each([
  [422, 'PAYROLL_WALLET_REFUSED', 'Fairsure refused these details. Check the date of birth.'],
  [409, 'PAYROLL_WALLET_MISMATCH', 'Fairsure already has a wallet with another BVN. Ask Fairsure to remove it, or reject this application.'],
])("keeps Fairsure's %s %s on the page word for word", async (status, code, message) => {
  await open();
  fail = request => request.method === 'post' ? { status, code, message } : undefined;
  press(screen.getByRole('button', { name: 'Approve' }));
  const dialog = await screen.findByRole('alertdialog'); detail.problem = message;
  fireEvent.click(within(dialog).getByRole('button', { name: 'Approve and open the wallet' }));
  expect(await within(dialog).findByRole('alert')).toHaveTextContent(message);
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  expect(await list('Look at these first')).toHaveTextContent(message);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Approve' })).toHaveFocus());
});
it('repeats an unfinished approval, whatever changed for the organization since', async () => {
  detail.approval_unfinished = true; detail.paid_plan = false; enabled = false;
  await open();
  expect(await list('Look at these first')).toHaveTextContent("The approval isn't finished");
  answer = request => request.method === 'post' ? (detail = { ...detail, status: 'approved', approval_unfinished: false, decided_at: '2026-12-26T09:00:00Z', wallet: wallet() }) : undefined;
  fireEvent.click(screen.getByRole('button', { name: 'Approve again' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Approve and open the wallet' }));
  expect(await screen.findByRole('region', { name: 'Approved' })).toBeInTheDocument();
});
it.each([['a paid plan', () => { detail.paid_plan = false; }, /no paid plan with payroll/], ['payroll on', () => { enabled = false; }, /Payroll is off/], ['an active organization', () => { detail.organization = { ...organization, status: 'suspended' }; }, /not active/]])('cannot approve without %s, and says so', async (_what, change, why) => {
  change(); await open();
  expect(await screen.findByRole('button', { name: 'Approve' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Approve' })).toHaveAccessibleDescription(why); expect(screen.getByRole('button', { name: 'Reject' })).toBeEnabled();
});
it('sees that payroll was turned on since the page loaded', async () => {
  enabled = false; show(); await list('Wallet applications'); await screen.findByRole('switch', { name: 'Payroll off' });
  enabled = true; fireEvent.click(screen.getByRole('button', { name: 'Review Lantern Foods Limited' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled()); expect(screen.queryByText(/Payroll is off/)).not.toBeInTheDocument();
});
it('reads identity again when the platform permission was taken away', async () => {
  const changed = vi.fn(); fail = request => request.path === 'applications' ? { status: 403, code: 'PLATFORM_ACCESS_DENIED', message: 'No access' } : undefined;
  show(manage, changed); await waitFor(() => expect(changed).toHaveBeenCalled());
});

it('freezes with a reason, says what owners are told, and asks again before repeating it', async () => {
  wallets = [wallet()]; show();
  press(await screen.findByRole('button', { name: "Freeze Lantern Foods's wallet" }));
  const confirm = async (reason: string) => {
    const dialog = await screen.findByRole('alertdialog', { name: "Freeze Lantern Foods's wallet" });
    expect(dialog).toHaveTextContent('told that it is frozen, but not why'); expect(dialog).toHaveTextContent('Money sent to it still arrives');
    fireEvent.change(within(dialog).getByLabelText('Reason'), { target: { value: reason } }); fireEvent.click(within(dialog).getByRole('button', { name: 'Freeze wallet' }));
  };
  answer = request => request.method === 'post' ? (wallets = [wallet({ status: 'frozen', frozen_at: '2026-12-26T09:00:00Z', freeze_reason: 'Fraud report', bank_side_pending: posts().length < 2 })])[0] : undefined;
  await confirm('Fraud report');
  expect(await screen.findByText('Bank side still to do.')).toBeInTheDocument(); expect(screen.getByText(/^Frozen here, but Fairsure hasn't confirmed yet/)).toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole('button', { name: "Unfreeze Lantern Foods's wallet" })).toHaveFocus());
  // A colleague may have unfrozen it since, so it is a new decision and never one press.
  press(screen.getByRole('button', { name: "Ask Fairsure again to freeze Lantern Foods's wallet" }));
  fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' })); expect(posts()).toHaveLength(1);
  press(await screen.findByRole('button', { name: "Ask Fairsure again to freeze Lantern Foods's wallet" })); await confirm('Still fraud');
  await waitFor(() => expect(screen.queryByText('Bank side still to do.')).not.toBeInTheDocument());
  expect(posts().map(({ path, body }) => [path, body!.reason])).toEqual([[`wallets/${organization.organization_id}/freeze`, 'Fraud report'], [`wallets/${organization.organization_id}/freeze`, 'Still fraud']]);
});
it.each([
  ['Open', 'Freeze', { status: 'active' }, { status: 'frozen', bank_side_pending: true }, /^Lantern Foods: Frozen here, but Fairsure hasn't confirmed yet/],
  ['Frozen', 'Unfreeze', { status: 'frozen' }, { status: 'active', restricted: true }, /^Lantern Foods: Fairsure still stops payments/],
] as const)('says what is unfinished when the wallet leaves the %s list', async (filter, action, from, to, message) => {
  const told = vi.spyOn(notify, 'info'); wallets = [wallet(from)]; show();
  fireEvent.click(within(await screen.findByRole('group', { name: 'Show wallets' })).getByRole('button', { name: filter }));
  fireEvent.click(await screen.findByRole('button', { name: `${action} Lantern Foods's wallet` })); const dialog = await screen.findByRole('alertdialog');
  answer = request => request.method === 'post' ? (wallets = [wallet(to)])[0] : undefined;
  fireEvent.change(within(dialog).getByLabelText('Reason'), { target: { value: 'Fraud report' } }); fireEvent.click(within(dialog).getByRole('button', { name: `${action} wallet` }));
  expect(await screen.findByText('No wallets here.')).toBeInTheDocument(); expect(told).toHaveBeenCalledWith(expect.stringMatching(message));
});
it('unfreezes with a reason and keeps the dialog when Fairsure cannot be reached', async () => {
  wallets = [wallet({ status: 'frozen', frozen_at: '2026-12-26T09:00:00Z', freeze_reason: 'Fraud report' })]; show();
  fail = request => request.method === 'post' ? { status: 502, code: 'PAYROLL_PROVIDER_UNAVAILABLE', message: "FairsurePay can't be reached. The wallet stays frozen." } : undefined;
  fireEvent.click(await screen.findByRole('button', { name: "Unfreeze Lantern Foods's wallet" }));
  const dialog = await screen.findByRole('alertdialog');
  fireEvent.change(within(dialog).getByLabelText('Reason'), { target: { value: 'Cleared' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Unfreeze wallet' }));
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('The wallet stays frozen.'); expect(within(dialog).getByLabelText('Reason')).toHaveValue('Cleared');
  fail = () => undefined; answer = request => request.method === 'post' ? (wallets = [wallet()])[0] : undefined;
  fireEvent.click(within(dialog).getByRole('button', { name: 'Unfreeze wallet' }));
  expect(await screen.findByRole('button', { name: "Freeze Lantern Foods's wallet" })).toBeInTheDocument();
  expect(posts().at(-1)).toEqual({ path: `wallets/${organization.organization_id}/unfreeze`, body: { reason: 'Cleared' } });
});
it('offers to open an active wallet Fairsure still holds, and shows viewers no actions', async () => {
  wallets = [wallet({ restricted: true })]; const page = show();
  expect(await screen.findByRole('button', { name: /^Unfreeze at Fairsure/ })).toBeInTheDocument();
  page.unmount(); wallets = [wallet({ status: 'frozen', bank_side_pending: true, frozen_at: '2026-12-26T09:00:00Z' })]; show(['platform.payroll.read']);
  expect(await screen.findByText('Bank side still to do.')).toBeInTheDocument();
  await act(async () => {}); expect(screen.queryByRole('button', { name: /unfreeze|fairsure again/i })).not.toBeInTheDocument();
});

// ---- The account withdrawals go to ----
const pickAccount = (dialog: HTMLElement, number = '0099887766') => { fireEvent.change(within(dialog).getByLabelText('Bank'), { target: { value: '044' } }); fireEvent.change(within(dialog).getByLabelText('Account number'), { target: { value: number } }); };
const bank = (request: Sent) => request.path === 'banks' ? [{ code: '044', name: 'Access Bank' }, { code: '058', name: 'GTBank' }] : request.path === 'bank-lookup' ? { account_name: 'ADA OBI', name_differs: true } : undefined;
it("changes the company bank account with the bank's name for it, a warning when that isn't the legal name, and a reason", async () => {
  wallets = [wallet()]; answer = request => bank(request) ?? (request.method === 'put' ? (wallets = [wallet({ withdrawal_account: { bank_name: 'Access Bank', account_number: '0099887766', account_name: 'ADA OBI', name_differs: true } })])[0] : undefined); show();
  const button = await screen.findByRole('button', { name: 'Change bank account of Lantern Foods' }); press(button); const dialog = await screen.findByRole('alertdialog');
  expect(dialog).toHaveTextContent('Now: GTBank 0123456789, LANTERN FOODS LTDLegal name: Lantern Foods Limited'); await within(dialog).findByRole('option', { name: 'Access Bank' });
  const save = () => fireEvent.click(within(dialog).getByRole('button', { name: 'Change bank account' }));
  save(); expect(within(dialog).getByRole('alert')).toHaveTextContent('wait for the account name'); pickAccount(dialog);
  expect(await within(dialog).findByText('ADA OBI')).toBeInTheDocument(); expect(within(dialog).getByRole('alert')).toHaveTextContent("This name isn't the legal name, Lantern Foods Limited."); expect(posts()).toEqual([{ path: 'bank-lookup', body: { bank_code: '044', account_number: '0099887766', organization_id: organization.organization_id } }]);
  save(); expect(within(dialog).getByText('Enter a reason for the audit log.')).toBeInTheDocument(); fireEvent.change(within(dialog).getByLabelText('Reason'), { target: { value: 'Letter from the director' } }); save();
  expect(await screen.findByText('Not the legal name, Lantern Foods Limited.')).toBeInTheDocument(); expect(sent.filter(request => request.method === 'put').map(({ path, body }) => ({ path, body }))).toEqual([{ path: `wallets/${organization.organization_id}/withdrawal-account`, body: { bank_code: '044', account_number: '0099887766', reason: 'Letter from the director' } }]);
});
it('keeps the account while a withdrawal is unfinished, and hands over when the platform sign-in has expired', async () => {
  const changed = vi.fn(); wallets = [wallet()]; answer = bank; show(manage, changed); fireEvent.click(await screen.findByRole('button', { name: 'Change bank account of Lantern Foods' })); const dialog = await screen.findByRole('alertdialog'); await within(dialog).findByRole('option', { name: 'Access Bank' });
  pickAccount(dialog); await within(dialog).findByText('ADA OBI'); fireEvent.change(within(dialog).getByLabelText('Reason'), { target: { value: 'Letter' } });
  fail = request => request.method === 'put' ? { status: 409, code: 'PAYROLL_WITHDRAWAL_UNFINISHED', message: 'A withdrawal is waiting for approval.' } : undefined; fireEvent.click(within(dialog).getByRole('button', { name: 'Change bank account' }));
  expect(await within(dialog).findByText('A withdrawal is waiting for approval.')).toBeInTheDocument(); expect(within(dialog).getByLabelText('Account number')).toHaveValue('0099887766'); expect(changed).not.toHaveBeenCalled();
  fail = request => request.method === 'put' ? { status: 403, code: 'MFA_EXPIRED', message: 'x' } : undefined; fireEvent.click(within(dialog).getByRole('button', { name: 'Change bank account' })); await waitFor(() => expect(changed).toHaveBeenCalledTimes(1));
});
it.each(['banks', 'bank-lookup'])('hands over when the platform sign-in has expired during %s', async path => {
  const changed = vi.fn(); wallets = [wallet()]; answer = bank; fail = request => request.path === path ? { status: 403, code: 'MFA_EXPIRED', message: 'x' } : undefined; show(manage, changed);
  fireEvent.click(await screen.findByRole('button', { name: 'Change bank account of Lantern Foods' })); const dialog = await screen.findByRole('alertdialog');
  if (path === 'bank-lookup') { await within(dialog).findByRole('option', { name: 'Access Bank' }); pickAccount(dialog); }
  await waitFor(() => expect(changed).toHaveBeenCalledTimes(1));
});
it('shows viewers the account without a way to change it, and none for a closed wallet', async () => {
  wallets = [wallet()]; const page = show(['platform.payroll.read']); expect(await screen.findByText(/LANTERN FOODS LTD/)).toBeInTheDocument(); expect(screen.queryByRole('button', { name: /Change bank account/ })).not.toBeInTheDocument();
  page.unmount(); wallets = [wallet({ status: 'closed' })]; show(); await list('Wallets'); expect(screen.queryByRole('button', { name: /Change bank account/ })).not.toBeInTheDocument();
});
