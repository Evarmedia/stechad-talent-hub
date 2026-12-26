import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import api from "@stechad/platform-client/apiService";
import { notify } from "@stechad/ui/sonner";
import { PayrollContext, type PayrollStatus } from "../../../../hooks/usePayroll";
import { me, tunde } from "./runFixtures";
import type { Withdrawal, WithdrawalApproval } from "./types";
import WalletDetails, { type PayrollWallet } from "./WalletDetails";

type Call = { url: string; method: string; body: Record<string, unknown>; params: Record<string, unknown> };
type Refusal = { status?: number; code?: string; message: string; [extra: string]: unknown } | undefined;
const account = { bank_name: "GTBank", account_number: "0123456789", account_name: "LANTERN FOODS LTD" };
const opened: PayrollWallet = { status: "active", opened_at: null, frozen_at: null, account: { bank_name: "Fairmoney MFB", account_number: "5012344471" }, tier: null, live: true, balance_minor: 12050000, spending: { restricted: false, limit_minor: null, explanation: null }, deposit_charge: { rate_bp: 100, cap_minor: 30000 }, transactions: [], total: 0, withdrawal_account: account };
const asked: Withdrawal = { id: "w1", status: "waiting", amount_minor: 5000000, fee_minor: null, account, asked_by: me, asked_at: "2026-12-26T09:00:00Z", approved_by: null, approved_at: null, settled_at: null, failure_reason: null, revision: 1 };
const sending: Withdrawal = { ...asked, status: "sending", approved_by: tunde, approved_at: "2026-12-26T09:10:00Z", revision: 2 }, sent: Withdrawal = { ...sending, status: "succeeded", fee_minor: 5000, settled_at: "2026-12-26T09:12:00Z", revision: 3 };
const both: PayrollStatus = { enabled: true, included: true, can_prepare: true, can_approve: true, is_payee: true, wallet: { status: "active" } };
let calls: Call[], wallet: PayrollWallet, rows: Withdrawal[], total: number | null, approval: Partial<WithdrawalApproval>, reply: (call: Call) => unknown, fail: (call: Call) => Refusal, wait: (call: Call) => Promise<void> | undefined; // wait: answers with things as they were when it was asked
beforeEach(() => {
  api.setToken("payroll"); api.setOrganization("a"); vi.spyOn(notify, "success"); vi.spyOn(notify, "error");
  calls = []; wallet = opened; rows = []; total = null; approval = {}; fail = () => undefined; wait = () => undefined;
  reply = call => { if (call.url.endsWith("/approval-code")) return { email: "samira@example.test", expires_at: new Date(Date.now() + 600000).toISOString() }; rows = [call.url.endsWith("/approve") ? sending : call.url.endsWith("/cancel") ? { ...asked, status: "cancelled", revision: 2 } : asked, ...rows.filter(row => row.id !== "w1")]; return rows[0]; };
  api.api.defaults.adapter = async config => {
    const call = { url: (config.url || "").replace(/^\/+/, ""), method: config.method || "get", body: config.data ? JSON.parse(config.data) : {}, params: config.params || {} };
    calls.push(call); const refused = fail(call);
    if (refused && !refused.status) throw { config, message: refused.message }; // lost on the way
    if (refused) throw { config, response: { status: refused.status, data: { success: false, ...refused } } };
    const waiting = rows[0], page = Number(call.params.page), size = Number(call.params.size);
    const data = call.method !== "get" ? reply(call) : call.url.endsWith("/withdrawals") ? { withdrawals: rows.slice((page - 1) * size, page * size), total: total ?? rows.length }
      : call.url.endsWith("/approval") ? { withdrawal: waiting, fees_minor: 5000, total_minor: 5005000, balance_minor: 12050000, shortfall_minor: 0, blockers: [], may_approve: true, why_not: null, ...approval } : wallet;
    await wait(call);
    return { config, data: { success: true, data }, status: 200, statusText: "OK", headers: {} };
  };
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });
const show = (access: Partial<PayrollStatus> = {}) => render(<MemoryRouter><PayrollContext.Provider value={{ data: { ...both, ...access }, loading: false, error: "", reload: () => {} }}><WalletDetails /></PayrollContext.Provider></MemoryRouter>);
const showToOwner = (hash = "") => render(<MemoryRouter initialEntries={[`/organization/settings${hash}`]}><WalletDetails organizationId="o1" /></MemoryRouter>); // nothing of HR around it
const press = (name: string | RegExp, inside: HTMLElement = document.body) => { const button = within(inside).getByRole("button", { name }); button.focus(); fireEvent.click(button); };
const posts = () => calls.filter(call => call.method === "post").map(({ url, body }) => ({ url, body }));
const list = () => screen.findByRole("list", { name: "Withdrawals" });
const heading = () => screen.findByRole("heading", { name: "Withdrawals" });
const askFor = async () => { fireEvent.click(await screen.findByRole("button", { name: "Withdraw money" })); return screen.findByRole("alertdialog", { name: "Withdraw money" }); };
const amount = (dialog: HTMLElement, value: string) => fireEvent.change(within(dialog).getByLabelText("Amount"), { target: { value } });

describe("asking", () => {
  it("says where the money goes, sends whole kobo and leaves it waiting for someone else", async () => {
    show(); expect(await screen.findByText(/^Money can only go back to your company bank account/)).toHaveTextContent("GTBank 0123456789, LANTERN FOODS LTD. To change it, contact STECHAD support.");
    const dialog = await askFor(); expect(dialog).toHaveTextContent("GTBank 0123456789, LANTERN FOODS LTD. Someone else approves it with an emailed code before it is sent. An owner may do that alone only when nobody else can."); amount(dialog, "50,000"); press("Ask for approval", dialog);
    expect(await screen.findByRole("heading", { name: "Approve this withdrawal" })).toBeInTheDocument(); expect(posts()).toEqual([{ url: "payroll/withdrawals", body: { amount_minor: 5000000 } }]);
    expect(await list()).toHaveTextContent(/Waiting for approval.*GTBank •••• 6789.*Asked for by Samira Bello.*₦50,000\.00/); expect(screen.queryByRole("button", { name: "Withdraw money" })).not.toBeInTheDocument(); await waitFor(async () => expect(await heading()).toHaveFocus());
  });
  it.each(["", "0.99", "1,000,000.01", "abc"])("refuses %j before anything is sent", async value => {
    show(); const dialog = await askFor(); amount(dialog, value); press("Ask for approval", dialog);
    expect(within(dialog).getByText("Enter an amount from ₦1 to ₦1,000,000.")).toBeInTheDocument(); expect(within(dialog).getByLabelText("Amount")).toHaveFocus(); expect(posts()).toEqual([]);
  });
  it("can ask for everything, and says how much that came to", async () => {
    reply = () => { rows = [{ ...asked, amount_minor: 12045000 }]; return rows[0]; }; show(); const dialog = await askFor(); fireEvent.click(within(dialog).getByRole("radio", { name: "Everything in the wallet" })); expect(within(dialog).queryByLabelText("Amount")).not.toBeInTheDocument(); press("Ask for approval", dialog);
    await waitFor(() => expect(notify.success).toHaveBeenCalledWith("₦120,450.00 is waiting for approval.")); expect(posts()).toEqual([{ url: "payroll/withdrawals", body: { everything: true } }]);
  });
  it("shows everything in the way in the server's words and keeps what was typed", async () => {
    fail = call => call.method === "post" ? { status: 409, code: "PAYROLL_WITHDRAWAL_BLOCKED", message: "x", blockers: [{ code: "payments_unfinished", message: "Salaries are still being paid." }, { code: "wallet_short", message: "The wallet is ₦50.00 short." }] } : undefined;
    show(); const dialog = await askFor(); amount(dialog, "120500"); press("Ask for approval", dialog);
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Salaries are still being paid. The wallet is ₦50.00 short."); expect(within(dialog).getByLabelText("Amount")).toHaveValue("120500");
  });
  it("shows the one somebody else asked for just before", async () => {
    fail = call => { if (call.method !== "post") return undefined; rows = [{ ...asked, asked_by: tunde }]; return { status: 409, code: "PAYROLL_WITHDRAWAL_UNFINISHED", message: "Another withdrawal is waiting for approval" }; };
    show(); const dialog = await askFor(); amount(dialog, "100"); press("Ask for approval", dialog); expect(await within(dialog).findByRole("alert")).toHaveTextContent("Another withdrawal is waiting for approval");
    press("Cancel", dialog); expect(await list()).toHaveTextContent("Asked for by Tunde Ola");
  });
});

describe("approving", () => {
  const code = async () => { const button = await screen.findByRole("button", { name: "Email me a code to approve" }); await waitFor(() => expect(button).toBeEnabled()); fireEvent.click(button); return screen.findByRole("alertdialog"); };
  it("shows what leaves the wallet, sends this version with the code, and follows it until the money is there", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true }); rows = [asked]; show({ can_prepare: false }); // someone who only approves
    expect(await screen.findByLabelText("What leaves the wallet")).toHaveTextContent("To GTBank 0123456789, LANTERN FOODS LTD₦50,000.00Transfer feesExpected₦50.00Leaves the wallet₦50,050.00"); expect(screen.getByLabelText("The wallet")).toHaveTextContent("Left in the wallet₦70,450.00");
    const dialog = await code(); expect(dialog).toHaveTextContent("samira@example.test"); fireEvent.change(within(dialog).getByLabelText("Confirmation code"), { target: { value: "123456" } }); press("Send ₦50,000.00", dialog);
    await waitFor(async () => expect(await list()).toHaveTextContent(/Being sent.*approved by Tunde Ola/)); expect(posts()).toEqual([{ url: "payroll/withdrawals/w1/approval-code", body: { revision: 1 } }, { url: "payroll/withdrawals/w1/approve", body: { revision: 1, code: "123456" } }]);
    expect(screen.queryByRole("heading", { name: "Approve this withdrawal" })).not.toBeInTheDocument(); expect(screen.queryByRole("button", { name: /withdraw/i })).not.toBeInTheDocument();
    const balance = () => calls.filter(call => call.url === "payroll/wallet").length, before = balance(); rows = [sent]; wallet = { ...opened, balance_minor: 7045000 }; await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(await screen.findByText("₦70,450.00")).toBeInTheDocument(); expect(balance()).toBe(before + 1); expect(await list()).toHaveTextContent(/Sent.*sent .*2026.*₦50\.00 fee/); expect(notify.success).toHaveBeenLastCalledWith("₦50,000.00 was sent to your bank account.");
    const reads = calls.length; await act(() => vi.advanceTimersByTimeAsync(20000)); expect(calls).toHaveLength(reads); // it ended, so nothing asks any more
  });
  it("never offers to enter a code that was sent for an earlier withdrawal", async () => {
    rows = [asked]; show(); press("Cancel", await code()); press("Cancel withdrawal"); press("Cancel withdrawal", await screen.findByRole("alertdialog", { name: "Cancel this withdrawal?" }));
    await screen.findByRole("button", { name: "Withdraw money" }); reply = () => { rows = [{ ...asked, id: "w2", amount_minor: 100000 }, ...rows]; return rows[0]; }; const dialog = await askFor(); amount(dialog, "1000"); press("Ask for approval", dialog); // the new one starts at the same revision
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()); fail = call => call.url.endsWith("/approval-code") ? { status: 429, code: "CONFIRMATION_CODE_RECENT", message: "A code was just sent.", retry_at: new Date(Date.now() + 30000).toISOString() } : undefined;
    const button = await screen.findByRole("button", { name: "Email me a code to approve" }); await waitFor(() => expect(button).toBeEnabled()); fireEvent.click(button);
    expect(await screen.findByText(/^Your last code was for another withdrawal, so it doesn't work for this one\. You can ask for a new one in (30|29) seconds\.$/)).toBeInTheDocument(); expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });
  it("gives the shortfall and what is in the way, without a link to the page it is on", async () => {
    rows = [asked]; approval = { balance_minor: 4000000, shortfall_minor: 1005000, blockers: [{ code: "wallet_short", message: "The wallet is ₦10,050.00 short.", people: [] }] }; show();
    expect(await screen.findByRole("region", { name: "1 thing in the way of approving" })).toHaveTextContent("The wallet is ₦10,050.00 short."); expect(screen.getByLabelText("The wallet")).toHaveTextContent("Short by₦10,050.00"); expect(screen.getByRole("button", { name: "Email me a code to approve" })).toBeDisabled(); expect(screen.queryByRole("link", { name: /wallet/i })).not.toBeInTheDocument();
  });
  it("shows why the person who asked can't approve, but lets them cancel", async () => {
    rows = [asked]; approval = { may_approve: false, why_not: { code: "PAYROLL_OWN_WITHDRAWAL", message: "You asked for this withdrawal, so someone else must approve it" } }; show({ can_approve: false });
    expect(await screen.findByText("You asked for this withdrawal, so someone else must approve it")).toBeInTheDocument(); expect(screen.queryByRole("button", { name: /to approve$/ })).not.toBeInTheDocument();
    press("Cancel withdrawal"); press("Cancel withdrawal", await screen.findByRole("alertdialog")); expect(await screen.findByRole("button", { name: "Withdraw money" })).toBeInTheDocument();
    expect(posts()).toEqual([{ url: "payroll/withdrawals/w1/cancel", body: { revision: 1 } }]); expect(await list()).toHaveTextContent("Cancelled"); await waitFor(async () => expect(await heading()).toHaveFocus());
  });
  it("cancels nothing that was approved meanwhile", async () => {
    rows = [asked]; show(); await screen.findByRole("heading", { name: "Approve this withdrawal" }); press("Cancel withdrawal");
    fail = call => { if (!call.url.endsWith("/cancel")) return undefined; rows = [sending]; return { status: 409, code: "PAYROLL_CHANGED", message: "x" }; }; press("Cancel withdrawal", await screen.findByRole("alertdialog"));
    expect(await screen.findByText("This withdrawal changed while you had it open.")).toBeInTheDocument(); await waitFor(async () => expect(await list()).toHaveTextContent("Being sent"));
  });
});

describe("when an answer is lost", () => {
  const after = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
  const gone = (end: string) => (call: Call): Refusal => call.url.endsWith(end) && call.method === "post" ? { message: "lost" } : undefined;
  const approve = async () => { const button = await screen.findByRole("button", { name: "Email me a code to approve" }); await waitFor(() => expect(button).toBeEnabled()); press("Email me a code to approve"); const dialog = await screen.findByRole("alertdialog"); fireEvent.change(within(dialog).getByLabelText("Confirmation code"), { target: { value: "123456" } }); press("Send ₦50,000.00", dialog); return dialog; };
  const ask = async () => { const dialog = await askFor(); amount(dialog, "50000"); press("Ask for approval", dialog); expect(await within(dialog).findByRole("alert")).toHaveTextContent("No answer came back, so this may have been asked for."); return dialog; };
  beforeEach(() => { vi.useFakeTimers({ shouldAdvanceTime: true }); });

  it.each([["being sent", sending, 0], ["sent already", sent, 1]])("says a withdrawal may have been approved, and finds out by itself: %s", async (_, now, balance) => {
    rows = [asked]; fail = gone("/approve"); show(); const dialog = await approve(); expect(await within(dialog).findByRole("alert")).toHaveTextContent("No answer came back, so this may have been approved.");
    press("Cancel", dialog); expect(screen.getByText("No answer came back, so this may have been approved")).toBeInTheDocument(); const before = calls.filter(call => call.url === "payroll/wallet").length;
    rows = [now]; await after(5000); expect(screen.queryByText(/^No answer came back/)).not.toBeInTheDocument(); expect(screen.queryByRole("heading", { name: "Approve this withdrawal" })).not.toBeInTheDocument(); expect(posts().filter(({ url }) => url.endsWith("/approve"))).toHaveLength(1);
    expect(calls.filter(call => call.url === "payroll/wallet")).toHaveLength(before + balance); expect(notify.success).toHaveBeenCalledTimes(balance);
  });
  it("shows a withdrawal that was asked for after all, so nobody asks twice", async () => {
    show(); fail = gone("/withdrawals"); await ask(); await after(5000); expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    rows = [asked]; await after(5000); expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(); expect(screen.getByRole("heading", { name: "Approve this withdrawal" })).toBeInTheDocument(); expect(screen.queryByText(/^No answer came back/)).not.toBeInTheDocument();
    expect(notify.success).toHaveBeenCalledTimes(1); expect(notify.success).toHaveBeenCalledWith("₦50,000.00 is waiting for approval."); expect(posts()).toHaveLength(1); await after(10); expect(await heading()).toHaveFocus();
  });
  it("keeps saying so after the dialog is closed and after two minutes, and looks again when asked", async () => {
    rows = [sent]; show(); fail = gone("/withdrawals"); press("Cancel", await ask()); expect(screen.getByText("No answer came back, so your withdrawal may have been asked for")).toBeInTheDocument();
    for (let read = 0; read < 26; read++) await after(5000); // one at a time, so each answer is drawn before the next
    expect(screen.getByText("This page has stopped checking. Check before you do anything else.")).toBeInTheDocument(); const reads = calls.length; await after(60000); expect(calls).toHaveLength(reads);
    rows = [{ ...asked, id: "w2" }, sent]; press("Check whether it was asked for"); await after(0); expect(screen.getByRole("heading", { name: "Approve this withdrawal" })).toBeInTheDocument(); expect(screen.queryByText(/^No answer came back/)).not.toBeInTheDocument(); expect(await heading()).toHaveFocus();
  });
  it("stops saying so once the server has answered", async () => {
    show(); fail = gone("/withdrawals"); const dialog = await ask(); fail = call => call.method === "post" ? { status: 409, code: "PAYROLL_WITHDRAWAL_BLOCKED", message: "x", blockers: [{ code: "wallet_short", message: "The wallet is short." }] } : undefined; press("Ask for approval", dialog);
    await waitFor(() => expect(within(dialog).getByRole("alert")).toHaveTextContent("The wallet is short.")); press("Cancel", dialog); expect(screen.queryByText(/^No answer came back/)).not.toBeInTheDocument();
  });
  it("says it once when a second try works", async () => {
    show(); fail = gone("/withdrawals"); const dialog = await ask(); fail = () => undefined; press("Ask for approval", dialog); expect(await screen.findByRole("heading", { name: "Approve this withdrawal" })).toBeInTheDocument(); await after(10000); expect(notify.success).toHaveBeenCalledTimes(1); expect(screen.queryByText(/^No answer came back/)).not.toBeInTheDocument();
  });
  it("doesn't say that nothing was cancelled when an earlier try had worked", async () => {
    rows = [asked]; show(); await screen.findByRole("heading", { name: "Approve this withdrawal" }); press("Cancel withdrawal"); const dialog = await screen.findByRole("alertdialog"); fail = gone("/cancel"); press("Cancel withdrawal", dialog); await within(dialog).findByRole("alert");
    rows = [{ ...asked, status: "cancelled", revision: 2 }]; fail = call => call.url.endsWith("/cancel") ? { status: 409, code: "PAYROLL_WRONG_STATUS", message: "x" } : undefined; press("Cancel withdrawal", dialog);
    expect(await screen.findByText("This withdrawal changed while you had it open.")).toBeInTheDocument(); expect(await list()).toHaveTextContent("Cancelled");
  });
  it("isn't fooled by an older answer that comes last", async () => {
    show(); fail = gone("/withdrawals"); const dialog = await ask(); let answer: () => void = () => {}; const held = new Promise<void>(resolve => { answer = resolve; });
    wait = call => call.url.endsWith("/withdrawals") && call.method === "get" ? held : undefined; await after(5000); wait = () => undefined; fail = () => undefined; press("Ask for approval", dialog); // a check is still on its way
    expect(await screen.findByRole("heading", { name: "Approve this withdrawal" })).toBeInTheDocument(); await after(100); await act(async () => answer());
    expect(screen.getByRole("heading", { name: "Approve this withdrawal" })).toBeInTheDocument(); expect(screen.queryByText("Nothing has been withdrawn.")).not.toBeInTheDocument();
  });
  describe("to cancelling", () => {
    const lose = async () => { rows = [asked]; show(); await screen.findByRole("heading", { name: "Approve this withdrawal" }); press("Cancel withdrawal"); const dialog = await screen.findByRole("alertdialog"); fail = gone("/cancel"); press("Cancel withdrawal", dialog); expect(await within(dialog).findByRole("alert")).toHaveTextContent("No answer came back, so this may have been cancelled."); return dialog; };
    it("says it may have been cancelled, and closes once it was", async () => {
      await lose(); await after(5000); expect(screen.getByRole("alertdialog")).toBeInTheDocument(); rows = [{ ...asked, status: "cancelled", revision: 2 }]; await after(5000);
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(); expect(await list()).toHaveTextContent("Cancelled"); expect(screen.queryByText(/^No answer came back/)).not.toBeInTheDocument(); expect(notify.success).toHaveBeenCalledTimes(1); expect(notify.success).toHaveBeenCalledWith("Withdrawal cancelled."); await after(10); expect(await heading()).toHaveFocus();
    });
    it("keeps saying so after the dialog is closed, and doesn't call an approved one cancelled", async () => {
      press("Keep it", await lose()); expect(screen.getByText("No answer came back, so this withdrawal may have been cancelled")).toBeInTheDocument(); rows = [sending]; await after(5000);
      expect(screen.queryByText(/^No answer came back/)).not.toBeInTheDocument(); expect(screen.getByText("This withdrawal changed while you had it open.")).toBeInTheDocument(); expect(await list()).toHaveTextContent("Being sent"); expect(notify.success).not.toHaveBeenCalled();
    });
  });
  it("only says that the latest is shown once it is", async () => {
    rows = [asked]; show(); await screen.findByRole("heading", { name: "Approve this withdrawal" }); press("Cancel withdrawal"); let answer: () => void = () => {}; const held = new Promise<void>(resolve => { answer = resolve; });
    wait = call => call.url.endsWith("/withdrawals") ? held : undefined; fail = call => call.url.endsWith("/cancel") ? { status: 409, code: "PAYROLL_CHANGED", message: "x" } : undefined; press("Cancel withdrawal", await screen.findByRole("alertdialog"));
    const box = (await screen.findByText("This withdrawal changed while you had it open.")).parentElement; expect(box).toHaveTextContent("Loading the latest…"); expect(box).not.toHaveTextContent("The latest is shown now");
    await act(async () => answer()); expect(box).toHaveTextContent("The latest is shown now.");
    press("Cancel withdrawal"); fail = call => call.url.endsWith("/cancel") ? { status: 409, code: "PAYROLL_CHANGED", message: "x" } : call.url.endsWith("/withdrawals") ? { status: 500, code: "SERVER_ERROR", message: "Server unavailable" } : undefined; press("Cancel withdrawal", await screen.findByRole("alertdialog"));
    expect((await screen.findByText("The latest could not be loaded.")).parentElement).not.toHaveTextContent("The latest is shown now");
  });
});

describe("the list", () => {
  it("says what became of each one, with the server's reason", async () => {
    rows = [{ ...sent, id: "w3", status: "failed", failure_reason: "The bank returned the money. It said: Account closed" }, { ...sent, id: "w2" }, { ...asked, status: "cancelled" }]; show(); const items = within(await list()).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent(/^Failed.*The bank returned the money. It said: Account closed.*failed /); expect(items[1]).toHaveTextContent(/^Sent.*₦50,000\.00₦50\.00 fee$/); expect(items[2]).toHaveTextContent(/^Cancelled/); expect(items[2]).not.toHaveTextContent("fee");
  });
  it("keeps the one that is waiting in sight on older pages", async () => {
    rows = [asked, ...Array.from({ length: 11 }, (_, index) => ({ ...sent, id: `old${index}` }))]; show(); await list(); press("Next"); await waitFor(async () => expect(within(await list()).getAllByRole("listitem")).toHaveLength(2)); expect(screen.getByRole("heading", { name: "Approve this withdrawal" })).toBeInTheDocument();
  });
  it("can't be asked for by people who only approve, or from a frozen wallet", async () => {
    const first = show({ can_prepare: false }); expect(await screen.findByText("Nothing has been withdrawn.")).toBeInTheDocument(); expect(screen.queryByRole("button", { name: "Withdraw money" })).not.toBeInTheDocument(); first.unmount();
    wallet = { ...opened, status: "frozen" }; show(); expect(await screen.findByText("Nothing has been withdrawn.")).toBeInTheDocument(); expect(screen.getByText(/nothing can be withdrawn for now/)).toBeInTheDocument(); expect(screen.queryByRole("button", { name: "Withdraw money" })).not.toBeInTheDocument();
  });
  it("still works with payroll off or out of the plan", async () => { show({ enabled: false, included: false }); expect(await screen.findByRole("button", { name: "Withdraw money" })).toBeInTheDocument(); });
  it("isn't there for a closed wallet", async () => { wallet = { ...opened, status: "closed" }; show(); expect(await screen.findByText("Closed")).toBeInTheDocument(); expect(calls.map(call => call.url)).toEqual(["payroll/wallet"]); });
  it("says when it can't be read, and tries again", async () => {
    fail = call => call.url.endsWith("/withdrawals") ? { status: 500, code: "SERVER_ERROR", message: "Server unavailable" } : undefined; show(); expect(await screen.findByRole("alert")).toHaveTextContent("The withdrawals could not be loaded. Server unavailable"); expect(screen.queryByRole("button", { name: "Withdraw money" })).not.toBeInTheDocument();
    fail = () => undefined; press("Try again"); expect(await screen.findByText("Nothing has been withdrawn.")).toBeInTheDocument();
  });
});

describe("the owners' own door", () => {
  it("does everything through the organization, without HR access", async () => {
    showToOwner("#payroll-wallet"); expect(await screen.findByRole("heading", { name: "Payroll wallet" })).toHaveFocus(); const dialog = await askFor(); expect(dialog).toHaveTextContent("Someone else approves it with an emailed code before it is sent. An owner may do that alone only when nobody else can."); amount(dialog, "50000"); press("Ask for approval", dialog);
    await screen.findByRole("heading", { name: "Approve this withdrawal" }); await screen.findByLabelText("What leaves the wallet"); expect(calls.every(call => call.url.startsWith("organizations/o1/payroll-wallet"))).toBe(true); expect(posts()).toEqual([{ url: "organizations/o1/payroll-wallet/withdrawals", body: { amount_minor: 5000000 } }]);
  });
  it("shows the server's reason when someone else can approve, also to the only owner", async () => {
    rows = [asked]; approval = { may_approve: false, why_not: { code: "PAYROLL_OWN_WITHDRAWAL", message: "You asked for this withdrawal, so someone else must approve it" } }; showToOwner();
    expect(await screen.findByText("You asked for this withdrawal, so someone else must approve it")).toBeInTheDocument(); expect(screen.queryByRole("button", { name: /to approve$/ })).not.toBeInTheDocument(); expect(screen.getByRole("button", { name: "Cancel withdrawal" })).toBeInTheDocument();
  });
  it.each([["no wallet", { status: 404, code: "PAYROLL_WALLET_NOT_FOUND", message: "x" }], ["someone who isn't an owner", { status: 403, code: "ORGANIZATION_OWNER_REQUIRED", message: "x" }]])("shows nothing for %s", async (_, refusal) => {
    fail = () => refusal; const { container } = showToOwner("#payroll-wallet"); await waitFor(() => expect(calls).toHaveLength(1)); await act(async () => {}); expect(container).toBeEmptyDOMElement();
  });
  it("shows nothing for a closed wallet", async () => { wallet = { ...opened, status: "closed" }; const { container } = showToOwner(); await waitFor(() => expect(calls).toHaveLength(1)); await act(async () => {}); expect(container).toBeEmptyDOMElement(); });
  it("says that the wallet is on its way to someone who followed a link to it, and keeps their place when it arrives", async () => {
    let answer: () => void = () => {}; const held = new Promise<void>(resolve => { answer = resolve; }); wait = call => call.url.endsWith("/payroll-wallet") ? held : undefined;
    const quiet = showToOwner(); await act(async () => {}); expect(quiet.container).toBeEmptyDOMElement(); quiet.unmount(); // nobody asked for it, and there may be none
    showToOwner("#payroll-wallet"); expect(screen.getByRole("heading", { name: "Payroll wallet" })).toHaveFocus(); expect(screen.getByText("Loading the wallet…")).toBeInTheDocument();
    await act(async () => answer()); expect(await screen.findByText("₦120,500.00")).toBeInTheDocument(); expect(screen.getByRole("heading", { name: "Payroll wallet" })).toHaveFocus();
  });
  it("stays in sight, with the focus, while it is tried again", async () => {
    fail = () => ({ status: 500, code: "SERVER_ERROR", message: "Server unavailable" }); showToOwner(); await screen.findByRole("alert"); let answer: () => void = () => {}; const held = new Promise<void>(resolve => { answer = resolve; });
    fail = () => undefined; wait = () => held; press("Try again"); expect(await screen.findByText("Loading the wallet…")).toBeInTheDocument(); expect(screen.getByRole("heading", { name: "Payroll wallet" })).toHaveFocus();
    await act(async () => answer()); expect(await screen.findByText("₦120,500.00")).toBeInTheDocument(); expect(screen.getByRole("heading", { name: "Payroll wallet" })).toHaveFocus();
  });
  it("never hides money behind a failed request", async () => {
    fail = () => ({ status: 500, code: "SERVER_ERROR", message: "Server unavailable" }); showToOwner(); expect(await screen.findByRole("alert")).toHaveTextContent("The payroll wallet could not be loaded. Server unavailable");
    fail = () => undefined; press("Try again"); expect(await screen.findByText("₦120,500.00")).toBeInTheDocument();
  });
});
