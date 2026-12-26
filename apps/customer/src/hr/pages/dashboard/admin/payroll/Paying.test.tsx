import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup as cleanupPage, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import api from "@stechad/platform-client/apiService";
import { PayrollContext, type PayrollStatus } from "../../../../hooks/usePayroll";
import Payroll from "./Payroll";
import PayrollRunPage from "./Run";
import PayrollRuns from "./Runs";
import PayrollWallet from "./Wallet";
import type { PayrollWallet as Wallet } from "./WalletDetails";
import { approvalOf, draft, exampleA, me, someone, submitted, tunde } from "./runFixtures";
import type { Payment, PayrollRun, RunApproval, RunPage } from "./types";

const saveFile = vi.hoisted(() => vi.fn());
vi.mock("../../../../lib/saveFile", () => ({ saveFile }));
vi.mock("../../../../../hooks/useAuthContext", () => ({ useAuthContext: () => ({ user: { user_id: "me" } }) }));

type Call = { url: string; method: string; body: Record<string, unknown>; params: Record<string, unknown> };
type Refusal = { status?: number; code?: string; message: string; [extra: string]: unknown } | undefined;
let calls: Call[], page: RunPage, approval: Partial<RunApproval>, reply: (call: Call) => unknown, fail: (call: Call) => Refusal, wait: (call: Call) => Promise<void> | undefined;
const short: Wallet = { status: "active", opened_at: null, frozen_at: null, account: { bank_name: "Test Bank", account_number: "0123456789" }, tier: null, live: false, balance_minor: 30000000, spending: { restricted: false, limit_minor: null, explanation: null }, deposit_charge: { rate_bp: 50, cap_minor: 50000 }, transactions: [], total: 0, withdrawal_account: { bank_name: "GTBank", account_number: "0987654321", account_name: "KORA STUDIO LTD" } };
const status: PayrollStatus = { enabled: true, included: true, can_prepare: true, can_approve: true, is_payee: true, wallet: { status: "active" } };
const waiting = submitted(tunde), code = { email: "samira@example.test", expires_at: new Date(Date.now() + 600000).toISOString() };
const counts = (paid: number, failed: number, unfinished: number) => ({ total: paid + failed + unfinished, paid, failed, unfinished, fees_minor: paid * 5000 });
const run = (extra: Partial<PayrollRun>): PayrollRun => ({ ...waiting, approver: me, approved_at: "2026-12-26T09:00:00Z", revision: 8, ...extra });
const payment = (extra: Partial<Payment>): Payment => ({ status: "queued", attempt: 1, fee_minor: null, failure_reason: null, sent_at: null, settled_at: null, ...extra });
const REFUSED_BANK = "The bank could not make this payment. It said: Account closed";
const paid = payment({ status: "succeeded", fee_minor: 5000, sent_at: "2026-12-26T09:01:00Z", settled_at: "2026-12-26T09:02:00Z" }), broken = payment({ status: "failed", failure_reason: REFUSED_BANK, sent_at: "2026-12-26T09:01:00Z", settled_at: "2026-12-26T09:03:00Z" });
const [ada, bola, chi] = [exampleA, someone("bola", "Bola Ade"), someone("chi", "Chi Eze", { paid_outside: true, bank: null })];
const partPaid = () => { page = { ...page, run: run({ status: "part_paid", payments: counts(1, 1, 0) }), payslips: [{ ...bola, payment: broken }, { ...ada, payment: paid, paid_at: paid.settled_at }, chi] }; };

beforeEach(() => {
  api.setToken("payroll"); api.setOrganization("a");
  calls = []; fail = () => undefined; wait = () => undefined; approval = {}; saveFile.mockClear();
  reply = call => { if (call.url.endsWith("/approval-code")) return code; page = { ...page, run: run({ status: "paying", payments: counts(0, 0, 2) }), payslips: [{ ...ada, payment: payment({}) }, { ...bola, payment: payment({}) }, chi] }; return page.run; };
  page = { run: waiting, payslips: [ada, bola, chi], total: 3, problems: [], out_of_date: false };
  api.api.defaults.adapter = async config => {
    const call = { url: (config.url || "").replace(/^\/+/, ""), method: config.method || "get", body: config.data ? JSON.parse(config.data) : {}, params: config.params || {} };
    calls.push(call); await wait(call);
    const refused = fail(call);
    if (refused) throw refused.status ? { config, response: { status: refused.status, data: { success: false, ...refused } } } : { config };
    if (call.url.startsWith("payroll/reports/")) return { config, data: new Blob(["PK"]), status: 200, statusText: "OK", headers: {} };
    const search = String(call.params.search || "").toLowerCase();
    const data = call.method !== "get" ? reply(call) : call.url.endsWith("/approval") ? approvalOf(page.run, approval) : call.url === "payroll/runs" ? { runs: [page.run], total: 1 } : call.url === "payroll/wallet" ? short : call.url === "payroll/withdrawals" ? { withdrawals: [], total: 0 }
      : { ...page, payslips: page.payslips.filter(item => item.name.toLowerCase().includes(search)) };
    return { config, data: { success: true, data }, status: 200, statusText: "OK", headers: {} };
  };
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });
const show = (access: Partial<PayrollStatus> = {}, path = "runs/r1") => render(<MemoryRouter initialEntries={[`/admin/payroll/${path}`]}><PayrollContext.Provider value={{ data: { ...status, ...access }, loading: false, error: "", reload: () => {} }}>
  <Routes><Route path="/admin/payroll" element={<Payroll />}><Route path="runs" element={<PayrollRuns />} /><Route path="runs/:id" element={<PayrollRunPage />} /><Route path="wallet" element={<PayrollWallet />} /></Route></Routes>
</PayrollContext.Provider></MemoryRouter>);
const press = (name: string | RegExp, inside: HTMLElement = document.body) => fireEvent.click(within(inside).getByRole("button", { name }));
const sent = (path: string) => calls.filter(call => call.method === "post" && call.url === `payroll/runs/r1/${path}`);
const reads = (path = "") => calls.filter(call => call.method === "get" && call.url === `payroll/runs/r1${path}`);
const ask = () => screen.findByRole("button", { name: "Email me a code to approve" });
const ready = async () => { await waitFor(async () => expect(await ask()).toBeEnabled()); return ask(); };
const openCode = async () => { fireEvent.click(await ready()); return screen.findByRole("alertdialog"); };
const enter = (dialog: HTMLElement, value = "123456") => fireEvent.change(within(dialog).getByLabelText("Confirmation code"), { target: { value } });
const SEND = "Send ₦491,576.00 to 2 people";
const table = () => screen.getByRole("table", { name: "People in this payroll" });
const row = (name: string) => within(table()).getByText(name).closest("tr")!;
const returnToTab = () => act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
const after = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
let release: () => void;
const hold = (path: string) => { const held = new Promise<void>(resolve => { release = resolve; }); wait = call => call.url.endsWith(path) ? held : undefined; };

describe("approving", () => {
  it("shows what leaves the wallet, with the page there while the balance is being read", async () => {
    hold("/approval"); show();
    expect(await screen.findByText(/Checking the wallet balance/)).toHaveAttribute("role", "status"); expect(table()).toBeInTheDocument(); expect(screen.queryByRole("button", { name: /to approve$/ })).not.toBeInTheDocument();
    await act(async () => release());
    expect(await screen.findByLabelText("What leaves the wallet")).toHaveTextContent("Take-home pay for 2 people₦491,576.00Transfer feesExpected₦100.00Leaves the wallet₦491,676.00");
    expect(screen.getByLabelText("The wallet")).toHaveTextContent("In the wallet now₦600,000.00Left after paying₦108,324.00");
    expect(await ready()).toHaveAccessibleDescription("The code has six digits. No money is sent until you enter it.");
  });
  it("gives the exact shortfall and the way to add money, and can't go on until it is solved", async () => {
    approval = { balance_minor: 30000000, shortfall_minor: 19167600, blockers: [{ code: "wallet_short", message: "The wallet is ₦191,676.00 short, with FairsurePay's fees.", people: [] }] }; show();
    const blockers = await screen.findByRole("region", { name: "1 thing in the way of approving" });
    expect(blockers).toHaveTextContent("The wallet is ₦191,676.00 short"); expect(within(blockers).getByRole("link", { name: "Add money to the wallet" })).toHaveAttribute("href", "/admin/payroll/wallet");
    expect(screen.getByLabelText("The wallet")).toHaveTextContent("Short by₦191,676.00");
    expect(await ask()).toBeDisabled(); expect(await ask()).toHaveAccessibleDescription("Sort out what is listed above, then check again.");
    approval = {}; press("Check the wallet again"); expect(await ready()).toBeInTheDocument(); expect(blockers).not.toBeInTheDocument();
  });
  it("names the people in the way and opens their payslip", async () => {
    approval = { blockers: [{ code: "bank_changed", message: "Bola Ade's bank account has changed since this was prepared.", people: [{ user_id: "bola", payslip_id: "s-bola", name: "Bola Ade" }] }, { code: "payments_unfinished", message: "Payments of this organization are still being made.", people: [] }] }; show();
    const blockers = await screen.findByRole("region", { name: "2 things in the way of approving" }); press("Open payslip for Bola Ade", blockers);
    expect(await screen.findByRole("dialog", { name: "Payslip for Bola Ade" })).toBeInTheDocument();
  });
  it("says when the balance could not be read", async () => {
    approval = { balance_minor: null, shortfall_minor: null, blockers: [{ code: "wallet_unreachable", message: "We couldn't reach FairsurePay to check the wallet. Try again in a minute.", people: [] }] }; show();
    expect(await screen.findByText("The wallet balance could not be read just now.")).toBeInTheDocument(); expect(screen.getByText(/couldn't reach FairsurePay/)).toBeInTheDocument(); expect(await ask()).toBeDisabled();
  });
  it("keeps the page and offers another try when the figures can't be loaded", async () => {
    fail = call => call.url.endsWith("/approval") ? { status: 500, message: "Payroll request failed. Try again." } : undefined; show();
    expect(await screen.findByRole("alert")).toHaveTextContent("What approving would send could not be loaded. Payroll request failed. Try again."); expect(table()).toBeInTheDocument(); expect(screen.queryByRole("button", { name: /to approve$/ })).not.toBeInTheDocument();
    fail = () => undefined; press("Try again"); expect(await ready()).toBeInTheDocument();
  });
  it("shows the payroll as it is now, not an error, when the figures are refused because someone else approved it", async () => {
    let answer: () => void = () => {}; const held = new Promise<void>(resolve => { answer = resolve; }); let first = true;
    wait = call => { if (call.url !== "payroll/runs/r1") return; if (!first) return held; first = false; };
    fail = call => { if (!call.url.endsWith("/approval")) return; page = { ...page, run: run({ status: "paying", approver: tunde, payments: counts(0, 0, 2) }) }; return { status: 409, code: "PAYROLL_WRONG_STATUS", message: "This payroll can't be changed any more." }; };
    show(); await waitFor(() => expect(reads()).toHaveLength(2)); expect(screen.getByText(/^Checking the wallet balance/)).toBeInTheDocument(); expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await act(async () => answer()); expect(await screen.findByRole("heading", { name: "Payments to 2 people" })).toBeInTheDocument(); expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
  it("needs no wallet when nobody is paid from it", async () => {
    approval = { transfers: 0, net_minor: 0, fees_minor: 0, total_minor: 0, balance_minor: null, shortfall_minor: null }; show();
    const dialog = await openCode(); expect(screen.getByText(/Nothing leaves the wallet/)).toBeInTheDocument(); expect(screen.queryByLabelText("The wallet")).not.toBeInTheDocument();
    enter(dialog); reply = () => { page = { ...page, run: run({ status: "paid" }) }; return page.run; }; press("Approve payroll", dialog);
    await waitFor(() => expect(screen.getAllByText("Paid").length).toBeGreaterThan(0)); expect(sent("approve")).toHaveLength(1);
  });
  it.each([["the person who submitted it", {}, "PAYROLL_OWN_RUN", "You submitted this payroll, so someone else must approve it"], ["someone who only prepares", { can_approve: false }, "PAYROLL_FORBIDDEN", "You need permission to approve payroll"]])("tells %s why they can't approve, with the figures to read", async (_, access, reason, message) => {
    approval = { may_approve: false, why_not: { code: reason, message } }; show(access);
    expect(await screen.findByText(message)).toBeInTheDocument(); expect(screen.getByLabelText("What leaves the wallet")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /to approve$/ })).not.toBeInTheDocument();
  });
  it("lets someone who only approves do it, and an owner who is alone approve their own", async () => {
    const view = show({ can_prepare: false }); expect(await ready()).toBeInTheDocument(); expect(screen.queryByRole("button", { name: "Cancel payroll" })).not.toBeInTheDocument(); view.unmount();
    page.run = submitted(me); show(); expect(await ready()).toBeInTheDocument();
  });
  it("opens nothing for someone with neither permission, and asks for nothing", async () => {
    show({ can_prepare: false, can_approve: false }); expect(await screen.findByRole("heading", { name: "Access denied" })).toBeInTheDocument(); expect(calls).toEqual([]);
  });
  it("can't be pressed on old figures: a newer payroll is loaded first", async () => {
    // Someone returned and submitted it again between reading the page and reading the wallet.
    const newer = { ...waiting, revision: 9, totals: { ...waiting.totals, wallet_net_minor: 60000000 } };
    show(); await screen.findByRole("heading", { name: "December 2026" }); await ready();
    let open: () => void = () => {}; wait = call => call.url === "payroll/runs/r1" ? new Promise(resolve => { open = resolve; }) : undefined; page = { ...page, run: newer };
    press("Check the wallet again");
    await waitFor(() => expect(reads()).toHaveLength(2)); expect(await ask()).toBeDisabled();
    wait = () => undefined; await act(async () => open()); fireEvent.click(await ready()); await waitFor(() => expect(sent("approval-code")).toHaveLength(1)); expect(sent("approval-code")[0].body).toEqual({ revision: 9 });
  });
  it("checks again when the person comes back to the tab, but not while they fetch the code", async () => {
    show(); await ready(); expect(reads("/approval")).toHaveLength(1); hold("/approval"); await returnToTab();
    expect(reads("/approval")).toHaveLength(2); expect(await ask()).toBeDisabled(); wait = () => undefined; await act(async () => release());
    await openCode(); await returnToTab(); expect(reads("/approval")).toHaveLength(2);
  });
});

describe("the emailed code", () => {
  it("says how much goes to how many people, approves this version once and starts following it", async () => {
    show(); const dialog = await openCode();
    expect(sent("approval-code")).toEqual([expect.objectContaining({ body: { revision: 7 } })]); expect(dialog).toHaveTextContent("We emailed a six-digit code to samira@example.test.");
    expect(within(dialog).getByRole("button", { name: SEND })).toBeDisabled(); enter(dialog);
    hold("/approve"); press(SEND, dialog); press("Approving…", dialog); fireEvent.submit(dialog.querySelector("form")!); await waitFor(() => expect(sent("approve")).toHaveLength(1)); await act(async () => release());
    expect(await screen.findByRole("heading", { name: "Payments to 2 people" })).toBeInTheDocument(); expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(sent("approve")).toEqual([expect.objectContaining({ body: { revision: 7, code: "123456" } })]); expect(screen.getByText(/^Approved by Samira Bello/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("heading", { name: "December 2026" })).toHaveFocus());
  });
  it("keeps a wrong or expired code in the dialog", async () => {
    show(); const dialog = await openCode(); enter(dialog); fail = call => call.url.endsWith("/approve") ? { status: 400, code: "CONFIRMATION_CODE_INVALID", message: "That code is wrong or has expired. Ask for a new one." } : undefined; press(SEND, dialog);
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("That code is wrong or has expired."); expect(within(dialog).getByLabelText("Confirmation code")).toHaveValue(""); expect(page.run.status).toBe("submitted");
    press("Cancel", dialog); await waitFor(async () => expect(await ask()).toHaveFocus());
  });
  it("goes on to the code when one was sent less than a minute ago, and waits as long as the server says", async () => {
    show(); press("Cancel", await openCode());
    fail = call => call.url.endsWith("/approval-code") ? { status: 429, code: "CONFIRMATION_CODE_RECENT", message: "A code was just sent.", retry_at: new Date(Date.now() + 30000).toISOString() } : undefined;
    const dialog = await openCode(); expect(dialog).toHaveTextContent("samira@example.test"); expect(within(dialog).getByRole("button", { name: /Send a new code in (30|29)s/ })).toBeDisabled();
  });
  it("doesn't say that a code was emailed when this page didn't ask for one", async () => {
    fail = call => call.url.endsWith("/approval-code") ? { status: 429, code: "CONFIRMATION_CODE_RECENT", message: "A code was just sent.", retry_at: new Date(Date.now() + 1000).toISOString() } : undefined;
    show(); const dialog = await openCode(); expect(dialog).toHaveTextContent("If you were sent a code for this payroll in the last minute, enter it."); expect(dialog).not.toHaveTextContent("We emailed");
    fail = () => undefined; fireEvent.click(await within(dialog).findByRole("button", { name: "Send a new code" }, { timeout: 3000 })); await waitFor(() => expect(dialog).toHaveTextContent("We emailed a six-digit code to samira@example.test."));
  });
  it("doesn't ask for a code that could not be emailed", async () => {
    fail = call => call.url.endsWith("/approval-code") ? { status: 502, code: "EMAIL_UNAVAILABLE", message: "We couldn't send the code. Try again in a minute." } : undefined;
    show(); fireEvent.click(await ready()); expect(await screen.findByRole("alert")).toHaveTextContent("We couldn't send the code. Try again in a minute.");
    fail = call => call.url.endsWith("/approval-code") ? { status: 429, code: "CONFIRMATION_CODE_RECENT", message: "A code was just sent.", retry_at: new Date(Date.now() + 41000).toISOString() } : undefined;
    fireEvent.click(await ready()); expect(await screen.findByText(/Your last code could not be emailed. You can ask for a new one in 4[01] seconds./)).toBeInTheDocument(); expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });
  it("never approves a version the person didn't see", async () => {
    show(); const dialog = await openCode(); enter(dialog); page = { ...page, run: { ...waiting, revision: 9, totals: { ...waiting.totals, net_minor: 80000000 } } }; approval = { net_minor: 55000000, total_minor: 55010000 };
    fail = call => call.url.endsWith("/approve") && call.body.revision !== 9 ? { status: 409, code: "PAYROLL_CHANGED", message: "Changed" } : undefined; press(SEND, dialog);
    expect(await screen.findByText("Nothing was approved, because this payroll changed while you had it open.")).toBeInTheDocument(); await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect((await screen.findAllByText("₦800,000.00")).length).toBeGreaterThan(0); expect(sent("approve")).toHaveLength(1);
    // The code they have was for the old version, so it isn't asked for again.
    fail = call => call.url.endsWith("/approval-code") ? { status: 429, code: "CONFIRMATION_CODE_RECENT", message: "A code was just sent.", retry_at: new Date(Date.now() + 20000).toISOString() } : undefined;
    fireEvent.click(await ready()); expect(await screen.findByText(/that code no longer works. You can ask for a new one in/)).toBeInTheDocument(); expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    fail = () => undefined; const again = await openCode(); expect(sent("approval-code").at(-1)?.body).toEqual({ revision: 9 }); expect(within(again).getByRole("button", { name: "Send ₦550,000.00 to 2 people" })).toBeInTheDocument();
  });
  it("says so when it no longer waits for approval", async () => {
    show(); await ready(); page = { ...page, run: run({ status: "paying", approver: tunde, payments: counts(1, 0, 1) }) }; fail = call => call.url.endsWith("/approval-code") ? { status: 409, code: "PAYROLL_WRONG_STATUS", message: "Wrong" } : undefined;
    press("Email me a code to approve"); expect(await screen.findByText("This payroll is no longer waiting for approval.")).toBeInTheDocument(); expect(await screen.findByText(/^Approved by Tunde Ola/)).toBeInTheDocument();
  });
  it("shows what got in the way at the last moment, before the wallet has been read again", async () => {
    show(); const dialog = await openCode(); enter(dialog); const blockers = [{ code: "wallet_short", message: "The wallet is ₦50.00 short.", people: [] }];
    fail = call => call.url.endsWith("/approve") ? { status: 409, code: "PAYROLL_APPROVAL_BLOCKED", message: "Short", blockers } : undefined; hold("/approval"); press(SEND, dialog);
    expect(await screen.findByText("The wallet is ₦50.00 short.")).toBeInTheDocument(); expect(screen.getByText(/^Nothing was approved or paid/)).toBeInTheDocument(); expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(); expect(await ask()).toBeDisabled();
    await waitFor(() => expect(screen.getByRole("heading", { name: "Approve December 2026" })).toHaveFocus());
    approval = { blockers }; await act(async () => release()); await waitFor(() => expect(screen.getByRole("button", { name: "Check the wallet again" })).toBeEnabled()); expect(await ask()).toBeDisabled();
  });
  describe("when the answer to an approval is lost", () => {
    const LOST = "No answer came back, so this may have been approved", box = () => screen.queryByText(LOST);
    const lose = async () => { const dialog = await openCode(); enter(dialog); fail = call => call.url.endsWith("/approve") ? { message: "lost" } : undefined; press(SEND, dialog); expect(await within(dialog).findByRole("alert")).toHaveTextContent(`${LOST}. If it was, this closes by itself in a minute or two.`); return dialog; };
    const approved = () => { page = { ...page, run: run({ status: "paying", payments: counts(0, 0, 2) }) }; };
    beforeEach(() => { vi.useFakeTimers({ shouldAdvanceTime: true }); });
    it.each([["no answer", { message: "lost" }], ["a server error", { status: 502, message: "Bad gateway" }]])("says it may have been approved on %s, and finds out by itself", async (_, answer) => {
      show(); await lose(); fail = call => call.url.endsWith("/approve") ? answer : undefined; await after(7000); expect(screen.getByRole("alertdialog")).toBeInTheDocument();
      approved(); await after(5000); expect(screen.getByRole("heading", { name: "Payments to 2 people" })).toBeInTheDocument(); expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(); expect(sent("approve")).toHaveLength(1);
      await after(10); expect(screen.getByRole("heading", { name: "December 2026" })).toHaveFocus();
    });
    it("stops looking after two minutes, keeps saying so, and looks again when asked", async () => {
      show(); press("Cancel", await lose()); expect(box()).toBeInTheDocument(); expect(screen.getByText(/^This page looks every few seconds/)).toBeInTheDocument();
      for (let read = 0; read < 30; read++) await after(5000); // one at a time, so each answer is drawn before the next
      const before = reads().length; expect(before).toBe(26); await after(60000); expect(reads()).toHaveLength(before); expect(box()).toBeInTheDocument(); expect(screen.getByText(/^This page has stopped checking\. Check before you do anything else/)).toBeInTheDocument();
      const button = screen.getByRole("button", { name: "Check whether it was approved" }); button.focus(); fireEvent.click(button); await after(0); expect(reads()).toHaveLength(before + 1); fireEvent.click(button); await after(0); expect(reads()).toHaveLength(before + 1); expect(button).toHaveFocus();
      approved(); await after(5000); expect(screen.getByRole("heading", { name: "Payments to 2 people" })).toBeInTheDocument(); expect(screen.getByRole("heading", { name: "December 2026" })).toHaveFocus();
    });
    it("stops saying so once the server has answered", async () => {
      show(); const dialog = await lose(); fail = call => call.url.endsWith("/approve") ? { status: 400, code: "CONFIRMATION_CODE_INVALID", message: "Wrong code." } : undefined; enter(dialog); press(SEND, dialog);
      await waitFor(() => expect(within(dialog).getByRole("alert")).toHaveTextContent("Wrong code.")); press("Cancel", dialog); expect(box()).not.toBeInTheDocument(); expect(await ask()).toBeEnabled();
    });
    it("doesn't say that nothing was approved when the payroll has changed since", async () => {
      show(); const dialog = await lose(); fail = call => call.url.endsWith("/approve") ? { status: 409, code: "PAYROLL_CHANGED", message: "Changed" } : undefined; enter(dialog); press(SEND, dialog);
      expect(await screen.findByText("This payroll changed while you had it open.")).toBeInTheDocument();
    });
  });
});

describe("a payroll that is being paid", () => {
  const paying = (extra: Partial<PayrollRun> = {}) => { page = { ...page, run: run({ status: "paying", payments: counts(0, 0, 2), ...extra }), payslips: [{ ...ada, payment: payment({ status: "sending", sent_at: "2026-12-26T09:01:00Z" }) }, { ...bola, payment: payment({}) }, chi] }; };
  const progress = () => screen.getByRole("region", { name: /^(Pay(ing|ments)|Some payments)/ });
  beforeEach(() => { vi.useFakeTimers({ shouldAdvanceTime: true }); paying(); });
  it("keeps up by itself, quietly, without losing the focus, the search or the page, and stops when it is done", async () => {
    Object.assign(page, { total: 30 }); show(); await screen.findByRole("heading", { name: "Payments to 2 people" }); expect(progress()).toHaveTextContent("While FairsurePay can't be reached, the ones not sent yet wait."); expect(within(row("Bola Ade")).getByText("Not sent yet")).toBeInTheDocument(); expect(progress()).toHaveTextContent("Paid0 of 2 peopleFailed0 of 2 peopleLeft2 of 2 people");
    press("Next"); await waitFor(() => expect(reads().at(-1)?.params.page).toBe(2)); await screen.findByText(/Page 2 of 2/);
    const search = screen.getByLabelText("Search people in this payroll"), news = screen.getByText("This payroll is approved. Its payments are sent by themselves."); search.focus(); let before = reads().length;
    page = { ...page, run: run({ status: "paying", revision: 9, payments: counts(1, 0, 1) }), payslips: [{ ...ada, payment: paid }, { ...bola, payment: payment({ status: "pending" }) }, chi] };
    let quiet = true; wait = async () => { await Promise.resolve(); quiet = quiet && table().closest("[aria-busy]")?.getAttribute("aria-busy") === "false"; };
    await after(5000); expect(reads()).toHaveLength(before + 1); expect(reads().at(-1)?.params).toEqual({ page: 2, size: 25 }); expect(progress()).toHaveTextContent("Paid1 of 2 people"); expect(quiet).toBe(true);
    expect(search).toHaveFocus(); expect(news).toHaveTextContent("This payroll is approved. Its payments are sent by themselves."); expect(within(row("Ada Obi")).getByText("Paid")).toBeInTheDocument();
    page = { ...page, run: run({ status: "paid", revision: 10, payments: counts(2, 0, 0) }) }; await after(5000); expect(news).toHaveTextContent("This payroll is paid."); expect(search).toHaveFocus();
    before = reads().length; await after(60000); expect(reads()).toHaveLength(before);
  });
  it("rests while the tab is hidden and catches up when it is back", async () => {
    show(); await screen.findByRole("heading", { name: "Payments to 2 people" }); const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true); await returnToTab();
    const before = reads().length; await after(60000); expect(reads()).toHaveLength(before);
    hidden.mockReturnValue(false); await returnToTab(); expect(reads()).toHaveLength(before + 1); await after(5000); expect(reads()).toHaveLength(before + 2);
  });
  it("stops after signing out and after leaving the page", async () => {
    const view = show(); await screen.findByRole("heading", { name: "Payments to 2 people" }); const before = reads().length;
    await act(async () => { window.dispatchEvent(new Event("stechad:signed-out")); }); await after(30000); expect(reads()).toHaveLength(before); view.unmount();
    show(); await screen.findByRole("heading", { name: "Payments to 2 people" }); const then = reads().length; cleanupPage(); await after(30000); expect(reads()).toHaveLength(then);
  });
  it("keeps what it has when a read fails, says so, and tries again", async () => {
    show(); await screen.findByRole("heading", { name: "Payments to 2 people" }); fail = () => ({ message: "lost" }); await after(5000);
    expect(screen.getByRole("alert")).toHaveTextContent("Network error. Check your connection."); expect(progress()).toBeInTheDocument();
    fail = () => undefined; await after(5000); expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
  it("says why it is on hold and since when, and asks less often", async () => {
    paying({ hold: { code: "wallet_short", reason: "The wallet doesn't hold enough for the payments that are left.", since: "2026-12-26T10:00:00Z" }, payments: counts(1, 0, 1) }); show();
    expect(await screen.findByRole("heading", { name: "Paying is on hold" })).toBeInTheDocument(); expect(progress()).toHaveTextContent(/On hold since .*2026.*The wallet doesn't hold enough for the payments that are left\.Paying goes on by itself once this is solved\./);
    expect(within(progress()).getByRole("link", { name: "Add money to the wallet" })).toHaveAttribute("href", "/admin/payroll/wallet"); expect(screen.getByText("On hold")).toBeInTheDocument();
    const before = reads().length; await after(20000); expect(reads()).toHaveLength(before); await after(10000); expect(reads()).toHaveLength(before + 1);
  });
  it("goes to the Wallet tab, with the account to send money to, for someone who only approves too", async () => {
    paying({ hold: { code: "wallet_short", reason: "Short", since: "2026-12-26T10:00:00Z" } }); show({ can_prepare: false }); await screen.findByRole("heading", { name: "Paying is on hold" });
    fireEvent.click(screen.getByRole("link", { name: "Add money to the wallet" })); expect(await screen.findByText("0123456789")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Wallet" })).toHaveAttribute("aria-current", "page");
  });
  it("doesn't say that paying has stopped when payments only take longer than a day", async () => {
    const reason = "A day after approval some payments are still not confirmed by FairsurePay. Nothing is stopped, and they are still being checked.";
    paying({ hold: { code: "unconfirmed", reason, since: "2026-12-27T10:00:00Z" }, payments: counts(1, 0, 1) }); show();
    expect(await screen.findByRole("heading", { name: "Some payments are not confirmed yet" })).toBeInTheDocument(); expect(progress()).toHaveTextContent(reason); expect(progress()).not.toHaveTextContent(/on hold|once this is solved/i); expect(screen.queryByText("On hold")).not.toBeInTheDocument(); expect(screen.getByRole("heading", { name: "December 2026" }).parentElement).toHaveTextContent("Being paid");
    expect(screen.getByText(`Some payments are not confirmed yet. ${reason}`)).toHaveAttribute("role", "status");
    page = { ...page, run: run({ status: "paid", revision: 10, payments: counts(2, 0, 0) }) }; await after(30000); expect(screen.getByText("This payroll is paid.")).toBeInTheDocument();
  });
  it("doesn't say that a payment waiting for another try was never sent, nor that anyone was paid into an account yet", async () => {
    paying(); page = { ...page, payslips: [{ ...ada, payment: payment({ sent_at: "2026-12-26T09:01:00Z" }) }, bola, chi] }; show(); await screen.findByRole("heading", { name: "Payments to 2 people" });
    expect(row("Ada Obi")).toHaveTextContent(/Not confirmed yetTried .*2026/); expect(row("Ada Obi")).not.toHaveTextContent("Not sent yet");
    press("Open payslip for Ada Obi", table()); const sheet = await screen.findByRole("dialog"); expect(within(sheet).getByText("Account")).toBeInTheDocument(); expect(within(sheet).queryByText("Paid into")).not.toBeInTheDocument();
  });
  it("asks nothing more while another page is loading", async () => {
    Object.assign(page, { total: 30 }); show(); await screen.findByRole("heading", { name: "Payments to 2 people" }); wait = () => new Promise(() => {}); press("Next"); await after(0);
    const before = reads().length; expect(reads().at(-1)?.params.page).toBe(2); await after(15000); expect(reads()).toHaveLength(before);
  });
  it("never replaces another page with a late answer", async () => {
    Object.assign(page, { total: 30 }); show(); await screen.findByRole("heading", { name: "Payments to 2 people" }); const answers: (() => void)[] = [];
    wait = () => new Promise(resolve => { answers.push(resolve); }); await after(5000); expect(answers).toHaveLength(1); // following page 1
    press("Next"); await after(0); expect(answers).toHaveLength(2);
    const first = page; page = { ...page, payslips: [someone("zed", "Zed Last")] }; await act(async () => answers[1]()); expect(within(table()).getByText("Zed Last")).toBeInTheDocument();
    page = first; await act(async () => answers[0]()); expect(within(table()).getByText("Zed Last")).toBeInTheDocument();
  });
  it("updates an open payslip too", async () => {
    show(); await screen.findByRole("heading", { name: "Payments to 2 people" }); press("Open payslip for Ada Obi", table()); const sheet = await screen.findByRole("dialog"); expect(sheet).toHaveTextContent("PaymentNot confirmed yetTried");
    page = { ...page, payslips: [{ ...ada, payment: broken }, bola, chi] }; await after(5000); expect(sheet).toHaveTextContent(`PaymentFailed${REFUSED_BANK}`);
  });
});

describe("what became of each payment", () => {
  it("shows failed ones as the server orders them, with why, when and what it cost, and people paid outside as such", async () => {
    partPaid(); show(); await screen.findByRole("table"); const rows = within(table()).getAllByRole("row").slice(1);
    expect(rows.map(item => item.querySelector("p")?.textContent)).toEqual(["Bola Ade", "Ada Obi", "Chi Eze"]);
    expect(rows[0]).toHaveTextContent(`Failed${REFUSED_BANK}`); expect(rows[1]).toHaveTextContent(/Paid.*2026.*₦50\.00 fee/); expect(rows[2]).toHaveTextContent("Paid outsideNot from the wallet"); expect(within(rows[2]).queryByText("Paid")).not.toBeInTheDocument();
    press("Open payslip for Bola Ade", table()); const sheet = await screen.findByRole("dialog"); expect(sheet).toHaveTextContent(`PaymentFailed${REFUSED_BANK}`); expect(within(sheet).queryByText("Paid into")).not.toBeInTheDocument();
  });
  it("says why a payment failed that was never sent, because the account was replaced after approval", async () => {
    const moved = "The bank account changed after this was approved. Pay them again to use the new one.";
    partPaid(); page = { ...page, payslips: [{ ...bola, payment: { ...broken, sent_at: null, failure_reason: moved } }, ...page.payslips.slice(1)] }; show(); await screen.findByRole("table");
    expect(row("Bola Ade")).toHaveTextContent(`Failed${moved}`); expect(row("Bola Ade")).not.toHaveTextContent("Sent"); press("Pay again");
    expect(await screen.findByRole("checkbox", { name: "Bola Ade" })).toHaveAccessibleDescription(expect.stringMatching(/^On this payroll: Access Bank •••• 6789.*The bank account changed after this was approved/));
  });
  it("adds what FairsurePay charged once everyone is paid, with who approved it and when", async () => {
    page = { ...page, run: run({ status: "paid", payments: counts(2, 0, 0) }), payslips: [{ ...ada, payment: paid, paid_at: paid.settled_at }, chi] }; show();
    expect(await screen.findByRole("region", { name: "Totals" })).toHaveTextContent("Paid from the wallet₦491,576.00To 2 people. FairsurePay charged ₦100.00, so ₦491,676.00 left the wallet. You pay ₦245,788.00 yourself, outside Stechad.");
    expect(screen.getByText(/^Approved by Samira Bello, .*2026/)).toBeInTheDocument(); expect(screen.queryByRole("button", { name: /again|approve/i })).not.toBeInTheDocument();
  });
  it("says what left the wallet when some could not be paid, not what would have", async () => {
    partPaid(); page.run = { ...page.run, payments: { ...counts(1, 1, 0), paid_minor: 24578800 } }; const { unmount } = show();
    expect(await screen.findByRole("region", { name: "Totals" })).toHaveTextContent("Paid from the wallet₦245,788.00To 1 of 2 people. FairsurePay charged ₦50.00, so ₦245,838.00 left the wallet. ₦245,788.00 could not be paid. You pay ₦245,788.00 yourself, outside Stechad.");
    unmount(); page = { ...page, run: { ...page.run, payments: { ...counts(0, 2, 0), paid_minor: 0 } } }; show();
    expect(await screen.findByRole("region", { name: "Totals" })).toHaveTextContent("Paid from the wallet₦0.00To 0 of 2 people. Nothing left the wallet. ₦491,576.00 could not be paid.");
  });
  it("uses the same words in the list of payrolls", async () => {
    const hold = { code: "refused", reason: "Why", since: "2026-12-26T10:00:00Z" }; page.run = run({ status: "paying", hold }); const view = show({}, "runs"); expect(within(await screen.findByRole("table", { name: "Payrolls" })).getByText("On hold")).toBeInTheDocument(); view.unmount();
    page.run = run({ status: "paying", hold: { ...hold, code: "unconfirmed" } }); show({}, "runs"); expect(within(await screen.findByRole("table", { name: "Payrolls" })).getByText("Being paid")).toBeInTheDocument();
  });
});

describe("tax and pension reports", () => {
  const reports = () => screen.findByRole("region", { name: "Tax and pension reports" });
  it.each([["prepare", { can_approve: false }], ["approve", { can_prepare: false }]])("downloads both, for people who only %s", async (_, access) => {
    partPaid(); show(access); const section = await reports(); press("Download the PAYE report for December 2026", section);
    await waitFor(() => expect(saveFile).toHaveBeenCalledWith(expect.any(Blob), "PAYE December 2026.xlsx")); press("Download the Pension report for December 2026", section);
    await waitFor(() => expect(saveFile).toHaveBeenLastCalledWith(expect.any(Blob), "Pension December 2026.xlsx")); expect(calls.map(call => call.url).filter(url => url.startsWith("payroll/reports"))).toEqual(["payroll/reports/paye?period=2026-12", "payroll/reports/pension?period=2026-12"]);
  });
  it("shows the server's sentence when one can't be made", async () => {
    partPaid(); show(); const section = await reports(); fail = call => call.url.startsWith("payroll/reports/") ? { status: 404, code: "PAYROLL_REPORT_NOT_READY", message: "There is no approved payroll for December 2026 yet" } : undefined; press(/PAYE/, section);
    expect(await within(section).findByRole("alert")).toHaveTextContent("There is no approved payroll for December 2026 yet"); expect(saveFile).not.toHaveBeenCalled();
  });
  it("offers none before approval", async () => { show(); await screen.findByRole("table"); expect(screen.queryByRole("region", { name: "Tax and pension reports" })).not.toBeInTheDocument(); });
});

describe("paying again", () => {
  const dayo = someone("dayo", "Dayo Eze", { payment: broken }), asked = { by: me, at: "2026-12-26T11:00:00Z", payslip_ids: ["s-bola"] };
  const twoFailed = () => { partPaid(); page = { ...page, run: { ...page.run, payments: counts(1, 2, 0) }, payslips: [page.payslips[0], dayo, ...page.payslips.slice(1)] }; };
  const openAgain = async () => { fireEvent.click(await screen.findByRole("button", { name: "Pay again" })); const dialog = await screen.findByRole("alertdialog", { name: "Pay again for December 2026" }); await within(dialog).findByRole("checkbox", { name: "Bola Ade" }); return dialog; };
  it("chooses everyone who failed, sends the ones left ticked, and shows who asked and when", async () => {
    twoFailed(); show(); expect(await screen.findByRole("region", { name: "Failed payments" })).toHaveTextContent("2 people could not be paid"); const dialog = await openAgain();
    expect(within(dialog).getAllByRole("checkbox").map(box => box.getAttribute("aria-checked"))).toEqual(["true", "true", "true"]); expect(within(dialog).queryByText("Ada Obi")).not.toBeInTheDocument(); expect(within(dialog).getByRole("checkbox", { name: "Bola Ade" })).toHaveAccessibleDescription(expect.stringMatching(/Access Bank •••• 6789.*Account closed/));
    fireEvent.click(within(dialog).getByRole("checkbox", { name: "Dayo Eze" })); expect(dialog).toHaveTextContent("1 person chosen, ₦245,788.00");
    reply = () => { page = { ...page, run: { ...page.run, revision: 9, pay_again: asked } }; return page.run; }; press("Send for approval", dialog);
    expect(await screen.findByText(/Samira Bello asked to pay 1 person again, .*2026/)).toBeInTheDocument(); expect(sent("pay-again")).toEqual([expect.objectContaining({ body: { payslip_ids: ["s-bola"], revision: 8 } })]);
    expect(await within(await screen.findByRole("table")).findByText("Paying them again, into the account shown, waits for approval.")).toBeInTheDocument();
  });
  it("sends nothing with nobody chosen", async () => {
    twoFailed(); show(); const dialog = await openAgain(); fireEvent.click(within(dialog).getByRole("checkbox", { name: "All 2 people" })); press("Send for approval", dialog);
    expect(within(dialog).getByRole("alert")).toHaveTextContent("Choose at least one person."); expect(sent("pay-again")).toEqual([]);
  });
  it("names who has no bank account", async () => {
    twoFailed(); show(); const dialog = await openAgain(); fail = call => call.url.endsWith("/pay-again") ? { status: 422, code: "PAYROLL_HAS_PROBLEMS", message: "x", problems: [{ user_id: "dayo", payslip_id: "s-dayo", name: "Dayo Eze", code: "missing_bank", message: "x" }] } : undefined; press("Send for approval", dialog);
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Nothing was sent. Dayo Eze has no bank account."); expect(within(dialog).getByText("Bank details missing").closest("li")).toHaveTextContent("Dayo Eze");
  });
  it.each(["PAYROLL_CHANGED", "PAYROLL_PAYSLIP_NOT_FAILED"])("shows the latest on %s", async reason => {
    partPaid(); show(); const dialog = await openAgain(); fail = call => call.url.endsWith("/pay-again") ? { status: 409, code: reason, message: "x" } : undefined; press("Send for approval", dialog);
    expect(await screen.findByText("This payroll changed while you had it open.")).toBeInTheDocument(); expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });
  it("doesn't say that nothing was done when an earlier try, whose answer was lost, had worked", async () => {
    partPaid(); show(); const dialog = await openAgain(); fail = call => call.url.endsWith("/pay-again") ? { message: "lost" } : undefined; press("Send for approval", dialog); await within(dialog).findByRole("alert");
    page = { ...page, run: { ...page.run, revision: 9, pay_again: asked } }; approval = { may_approve: false, why_not: { code: "PAYROLL_OWN_RUN", message: "Someone else must approve it" }, payslips: [] }; fail = call => call.url.endsWith("/pay-again") ? { status: 409, code: "PAYROLL_CHANGED", message: "x" } : undefined; press("Send for approval", dialog);
    expect(await screen.findByText("This payroll changed while you had it open.")).toBeInTheDocument(); expect(screen.queryByText(/Nothing was done/)).not.toBeInTheDocument(); expect(await screen.findByText(/Samira Bello asked to pay 1 person again/)).toBeInTheDocument();
  });
  it("finds everyone who failed, however many pages they fill", async () => {
    const many = Array.from({ length: 101 }, (_, index) => someone(`p${index}`, `Person ${index}`, { payment: broken })); partPaid(); page = { ...page, run: { ...page.run, payments: counts(1, 101, 0) }, payslips: [{ ...bola, payment: broken }] }; show(); await screen.findByRole("table");
    const answer = api.api.defaults.adapter as (config: { params?: { size?: number; page?: number } }) => Promise<{ data: { data: RunPage } }>;
    api.api.defaults.adapter = (async (config: Parameters<typeof answer>[0]) => { const response = await answer(config), { size, page: number = 1 } = config.params || {}; if (size === 100) response.data.data = { ...page, run: { ...page.run, revision: number === 1 ? 8 : 9 }, payslips: many.slice(number * 100 - 100, number * 100) }; return response; }) as typeof api.api.defaults.adapter;
    press("Pay again"); expect(await screen.findByText(/^101 people chosen/)).toBeInTheDocument(); press("Send for approval"); await waitFor(() => expect(sent("pay-again")[0]?.body.payslip_ids).toHaveLength(101)); expect(sent("pay-again")[0].body.revision).toBe(8); // the older of the two versions read, so the server can refuse it
 
  }, 15000); // drawing this many people takes seconds on a busy machine
  it("is approved like a payroll, for the people listed with their account now", async () => {
    partPaid(); page = { ...page, run: { ...page.run, pay_again: { ...asked, by: tunde } } }; approval = { transfers: 1, net_minor: 24578800, fees_minor: 5000, total_minor: 24583800, payslips: [{ ...bola, bank: { bank_name: "GTBank", last4: "4321", account_name: "BOLA ADE" }, payment: broken }] }; show({ can_prepare: false });
    expect(await screen.findByRole("list", { name: "People to pay again" })).toHaveTextContent(`Bola AdeInto GTBank •••• 4321, BOLA ADELast time: ${REFUSED_BANK}₦245,788.00`); expect(screen.getByText(/Tunde Ola asked to pay 1 person again/)).toBeInTheDocument(); expect(screen.queryByRole("button", { name: /paid again/ })).not.toBeInTheDocument();
    const dialog = await openCode(); enter(dialog); press("Send ₦245,788.00 to 1 person", dialog); await waitFor(() => expect(sent("approve")[0]?.body).toEqual({ revision: 8, code: "123456" }));
  });
  it("lets the person who asked change it but not approve it", async () => {
    twoFailed(); page = { ...page, run: { ...page.run, pay_again: asked } }; approval = { may_approve: false, why_not: { code: "PAYROLL_OWN_RUN", message: "You asked to pay these people again, so someone else must approve it" }, payslips: [] }; show();
    expect(await screen.findByText(/You asked to pay these people again/)).toBeInTheDocument(); expect(screen.queryByRole("button", { name: /to approve$/ })).not.toBeInTheDocument(); press("Change who is paid again");
    const dialog = await screen.findByRole("alertdialog"); expect(await within(dialog).findByRole("checkbox", { name: "Bola Ade" })).toBeChecked(); expect(within(dialog).getByRole("checkbox", { name: "Dayo Eze" })).not.toBeChecked();
  });
  it("gives people who only approve the reasons, without the button", async () => {
    partPaid(); show({ can_prepare: false }); expect(await screen.findByText(/Someone who prepares payroll can ask to pay them again/)).toBeInTheDocument(); expect(screen.queryByRole("button", { name: "Pay again" })).not.toBeInTheDocument();
  });
});
