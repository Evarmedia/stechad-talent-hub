import { beforeEach, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import api from "@stechad/platform-client/apiService";
import { PayrollContext, type PayrollStatus } from "../../../../hooks/usePayroll";
import BankChanges from "./BankChanges";
import Payroll from "./Payroll";
import PayrollSettings from "./PayrollSettings";
import PayrollPeople from "./People";
import type { BankChange, OrganizationPay, PayrollPerson, PaySetup } from "./types";

const setup: PaySetup = { gross_minor: 35000000, included: true, paid_outside: false, annual_rent_minor: 0, nhf_enabled: false, tax_state: "Lagos", tax_id: null, pension_provider: null, pension_pin: null, recurring_items: [{ id: "i1", kind: "allowance", label: "Data", amount_minor: 1000050, taxable: true }], pay_from: null, pay_until: null, revision: 3 };
const person = (user_id: string, name: string, extra: Partial<PayrollPerson> = {}): PayrollPerson => ({ user_id, name, email: `${user_id}@example.test`, employee_id: "STE0001", job_title: "Engineer", department: "Product", avatar: null, left: false, setup, bank: { status: "active", bank_name: "Access Bank", last4: "6789", account_name: name.toUpperCase() }, ...extra });
const settings: OrganizationPay = { split: { basic: 5000, housing: 2000, transport: 2000, other: 1000 }, pension_enabled: true, payday: 28, revision: 1 };
const account = { bank_name: "Access Bank", account_number: "0123456789", account_name: "ADA OBI" };
const change: BankChange = { id: "c1", user_id: "ada", name: "Ada Obi", email: "ada@example.test", requested_at: "2026-12-20T09:00:00Z", can_decide: true, old: account, new: { bank_name: "GTBank", account_number: "9876543210", account_name: "ADA N OBI" } };

type Call = { url: string; method: string; body: Record<string, unknown>; params: Record<string, unknown> };
let calls: Call[], people: PayrollPerson[], ready: number, organization: OrganizationPay, changes: BankChange[], listing: (page: number) => Promise<{ people: PayrollPerson[]; total: number }>, fail: (call: Call) => { status: number; code: string; message: string } | undefined;
const status: PayrollStatus = { enabled: true, included: true, can_prepare: true, can_approve: true, is_payee: true, wallet: null };
beforeEach(() => {
  api.setToken("payroll"); api.setOrganization("a");
  calls = []; ready = 2; organization = settings; changes = [change]; fail = () => undefined;
  listing = async () => ({ people, total: people.length });
  people = [person("ada", "Ada Obi"), person("bola", "Bola Ade", { setup: null, bank: { status: "missing", bank_name: null, last4: null, account_name: null } }), person("chi", "Chi Eze", { setup: { ...setup, paid_outside: true }, bank: { status: "missing", bank_name: null, last4: null, account_name: null } })];
  api.api.defaults.adapter = async config => {
    const call = { url: (config.url || "").replace(/^\/+/, ""), method: config.method || "get", body: config.data ? JSON.parse(config.data) : {}, params: config.params || {} };
    calls.push(call);
    const refused = fail(call);
    if (refused) throw { config, response: { status: refused.status, data: { success: false, code: refused.code, message: refused.message } } };
    const data = call.url === "payroll/people" ? { ...await listing(Number(call.params.page)), summary: { people: people.length, ready, missing_pay: 1, missing_bank: 1, monthly_gross_minor: ready * 35000000 } }
      : call.url === "payroll/settings" ? (call.method === "put" ? { ...call.body, revision: 2 } : organization)
        : call.url === "payroll/bank-changes" ? changes : call.url.startsWith("payroll/people/") ? { ...call.body, revision: Number(call.body.revision) + 1 } : { id: "c1", status: "active" };
    return { config, data: { success: true, data }, status: 200, statusText: "OK", headers: {} };
  };
});
const show = (path = "people", access: Partial<PayrollStatus> | null = {}, state = {}) => render(<MemoryRouter initialEntries={[`/admin/payroll/${path}`]}><PayrollContext.Provider value={{ data: access && { ...status, ...access }, loading: false, error: "", reload: () => {}, ...state }}>
  <Routes><Route path="/admin/payroll" element={<Payroll />}><Route path="people" element={<PayrollPeople />} /><Route path="bank-changes" element={<BankChanges />} /><Route path="settings" element={<PayrollSettings />} /></Route></Routes>
</PayrollContext.Provider></MemoryRouter>);
const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const saves = () => calls.filter(call => call.method === "put");

it.each([[{ enabled: false }, "Payroll is off"], [{ included: false }, "Your plan does not include payroll"], [{ can_prepare: false, can_approve: false }, "Access denied"]])("asks for no pay details when the status is %o", (access, heading) => {
  show("people", access);
  expect(screen.getByRole("heading", { name: heading })).toBeInTheDocument();
  expect(calls).toEqual([]);
});
it("offers another try when the status can't be loaded", () => {
  let tries = 0;
  show("people", null, { error: "Network error.", reload: () => { tries += 1; } });
  expect(screen.getByRole("alert")).toHaveTextContent("Network error.");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(tries).toBe(1); expect(calls).toEqual([]);
});

it("sums up who is ready and shows what each person is missing, with only the last four digits", async () => {
  show();
  const table = await screen.findByRole("table", { name: "People and pay" });
  const row = (name: string) => within(within(table).getByText(name).closest("tr")!);
  expect(screen.getByText("Gross pay a month").nextSibling).toHaveTextContent("₦700,000.00");
  expect(row("Ada Obi").getByText("₦350,000.00")).toBeInTheDocument();
  expect(row("Ada Obi").getByText("Ready")).toBeInTheDocument();
  expect(row("Ada Obi").getByText("•••• 6789")).toBeInTheDocument();
  expect(row("Bola Ade").getByText("Pay missing")).toBeInTheDocument();
  expect(row("Bola Ade").getByRole("button", { name: "Set pay for Bola Ade" })).toBeInTheDocument();
  expect(row("Chi Eze").getByText("Paid outside")).toBeInTheDocument();
  expect(within(screen.getByRole("navigation", { name: "Payroll" })).getByRole("link", { name: "People and pay" })).toHaveAttribute("aria-current", "page");
});
it("searches once typing stops and says when nobody matches", async () => {
  show(); await screen.findByRole("table");
  people = [];
  type("Search people", "z"); type("Search people", "zed");
  expect(await screen.findByText("Nobody matches “zed”.")).toBeInTheDocument();
  expect(calls.filter(call => call.url === "payroll/people").map(call => call.params.search)).toEqual([undefined, "zed"]);
  expect(screen.getByLabelText("Search people")).toHaveValue("zed");
});
it("shows an error with a retry when the list can't be loaded", async () => {
  fail = () => ({ status: 500, code: "X", message: "Server unavailable" });
  show();
  expect(await screen.findByRole("alert")).toHaveTextContent("Server unavailable");
  fail = () => undefined;
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("table")).toBeInTheDocument();
});

const row = (name: string) => within(screen.getByRole("table")).getByRole("button", { name });
// A browser focuses the button it clicks; jsdom doesn't.
const edit = async (name: string) => { await waitFor(() => expect(row(name)).toHaveAttribute("aria-disabled", "false")); row(name).focus(); fireEvent.click(row(name)); return screen.findByRole("dialog"); };
it("previews the split while typing and saves the whole setup in kobo with its revision", async () => {
  show();
  const sheet = await edit("Edit pay for Ada Obi");
  expect(screen.getByLabelText("Gross pay a month")).toHaveValue("350,000");
  await waitFor(() => expect(within(sheet).getByLabelText("How the gross pay is split")).toHaveTextContent("Basic 50%₦175,000.00"));
  type("Gross pay a month", "412333.33");
  // Rounded down to a kobo, with the odd kobo in basic.
  expect(within(sheet).getByLabelText("How the gross pay is split")).toHaveTextContent("Basic 50%₦206,166.68Housing 20%₦82,466.66Transport 20%₦82,466.66Other 10%₦41,233.33");
  fireEvent.blur(screen.getByLabelText("Gross pay a month"));
  expect(screen.getByLabelText("Gross pay a month")).toHaveValue("412,333.33");
  fireEvent.click(screen.getByRole("switch", { name: "Paid outside Stechad" }));
  fireEvent.click(screen.getByRole("button", { name: "Add deduction" }));
  type("Deduction name", " Loan "); fireEvent.change(screen.getAllByLabelText("Amount a month")[1], { target: { value: "5,000" } });
  type("Rent they pay a year", "1200000"); type("First day paid", "2026-12-10"); type("Tax ID", " ");
  fireEvent.click(screen.getByRole("button", { name: "Save pay" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(saves()).toEqual([expect.objectContaining({ url: "payroll/people/ada", body: { ...setup, gross_minor: 41233333, paid_outside: true, annual_rent_minor: 120000000, pay_from: "2026-12-10", recurring_items: [setup.recurring_items[0], { id: expect.any(String), kind: "deduction", label: "Loan", amount_minor: 500000, taxable: false }] } })]);
  // The list is read again, so the new salary and totals show.
  expect(calls.filter(call => call.url === "payroll/people")).toHaveLength(2);
});
it("starts from an empty setup for someone new", async () => {
  show(); await edit("Set pay for Bola Ade");
  type("Gross pay a month", "₦80,000"); fireEvent.click(screen.getByRole("button", { name: "Save pay" }));
  await waitFor(() => expect(saves()).toHaveLength(1));
  expect(saves()[0].body).toMatchObject({ gross_minor: 8000000, included: true, paid_outside: false, recurring_items: [], tax_state: null, revision: 0 });
});
it("catches wrong amounts and dates before sending and focuses the first", async () => {
  show(); await edit("Edit pay for Ada Obi");
  type("Gross pay a month", "35o,000"); type("First day paid", "2026-12-10"); type("Last day paid", "2026-12-01");
  fireEvent.click(screen.getByRole("button", { name: "Add allowance" }));
  fireEvent.click(screen.getByRole("button", { name: "Save pay" }));
  const gross = screen.getByLabelText("Gross pay a month");
  expect(gross).toHaveFocus(); expect(gross).toHaveAccessibleDescription(/Enter an amount in naira/);
  expect(screen.getByLabelText("Last day paid")).toHaveAccessibleDescription("The last day is before the first day.");
  expect(screen.getByText("Enter a name.")).toBeInTheDocument();
  expect(saves()).toEqual([]);
});
it.each(["First day paid", "Last day paid"])("refuses an impossible date as the %s instead of clearing the saved one", async (label) => {
  people = [person("ada", "Ada Obi", { setup: { ...setup, pay_from: "2026-01-10", pay_until: "2026-03-31" } })];
  show(); await edit("Edit pay for Ada Obi");
  // What Chrome does when 31 February is typed: the value becomes empty and validity.badInput is set.
  type(label, ""); Object.defineProperty(screen.getByLabelText(label), "validity", { value: { badInput: true }, configurable: true });
  fireEvent.click(screen.getByRole("button", { name: "Save pay" }));
  expect(screen.getByLabelText(label)).toHaveFocus(); expect(screen.getByLabelText(label)).toHaveAccessibleDescription(/isn't a real date/);
  expect(saves()).toEqual([]);
  // Clearing it on purpose is still allowed.
  Object.defineProperty(screen.getByLabelText(label), "validity", { value: { badInput: false } });
  fireEvent.click(screen.getByRole("button", { name: "Save pay" }));
  await waitFor(() => expect(saves()).toHaveLength(1));
  expect(saves()[0].body[label === "First day paid" ? "pay_from" : "pay_until"]).toBeNull();
});
it("keeps what was typed when someone else saved first, then loads the latest", async () => {
  fail = call => call.method === "put" ? { status: 409, code: "PAYROLL_CHANGED", message: "Changed" } : undefined;
  show(); await edit("Edit pay for Ada Obi");
  type("Gross pay a month", "400000"); fireEvent.click(screen.getByRole("button", { name: "Save pay" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Someone else changed this person's pay");
  expect(screen.getByLabelText("Gross pay a month")).toHaveValue("400000");
  expect(screen.getByRole("button", { name: "Save pay" })).toBeDisabled();
  people = [person("ada", "Ada Obi", { setup: { ...setup, gross_minor: 36000000, revision: 4 } })]; fail = () => undefined;
  fireEvent.click(screen.getByRole("button", { name: "Load the latest" }));
  await waitFor(() => expect(screen.getByLabelText("Gross pay a month")).toHaveValue("360,000"));
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Save pay" }));
  await waitFor(() => expect(saves().at(-1)?.body.revision).toBe(4));
});
it("opens no row that is about to be replaced, so typed pay is never lost", async () => {
  const release: (() => void)[] = [];
  listing = async () => { if (calls.some(call => call.params.search)) await new Promise<void>(resolve => release.push(resolve)); return { people, total: 30 }; };
  const loaded = async (count: number) => { await waitFor(() => expect(release).toHaveLength(count)); fireEvent.click(row("Edit pay for Ada Obi")); expect(screen.queryByRole("dialog")).not.toBeInTheDocument(); release[count - 1](); await waitFor(() => expect(row("Edit pay for Ada Obi")).toHaveAttribute("aria-disabled", "false")); };
  show(); await screen.findByRole("table");
  type("Search people", "a");
  // The search hasn't been sent yet, but these rows are already out of date.
  fireEvent.click(row("Edit pay for Ada Obi")); expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  await loaded(1);
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await loaded(2);
  await edit("Edit pay for Ada Obi"); type("Gross pay a month", "400000");
  fireEvent.click(screen.getByRole("button", { name: "Save pay" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  await loaded(3);
});
it("gives focus back to the row's button after closing or saving", async () => {
  show();
  await screen.findByRole("table");
  for (const button of ["Cancel", "Save pay"]) {
    await edit("Edit pay for Ada Obi");
    fireEvent.click(screen.getByRole("button", { name: button }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(row("Edit pay for Ada Obi")).toHaveFocus());
  }
});
it("closes the sheet for good when the person has left the list", async () => {
  fail = call => call.method === "put" ? { status: 409, code: "PAYROLL_CHANGED", message: "Changed" } : undefined;
  const everyone = people;
  show(); await edit("Edit pay for Ada Obi");
  fireEvent.click(screen.getByRole("button", { name: "Save pay" }));
  people = everyone.slice(1); fireEvent.click(await screen.findByRole("button", { name: "Load the latest" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  await waitFor(() => expect(screen.getByRole("heading", { name: "Payroll" })).toHaveFocus());
  people = everyone; type("Search people", "a");
  await waitFor(() => expect(row("Edit pay for Ada Obi")).toHaveAttribute("aria-disabled", "false"));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
it("shows and builds on the saved pay even when the list can't be read again", async () => {
  show(); await edit("Edit pay for Ada Obi");
  fail = call => call.url === "payroll/people" ? { status: 500, code: "X", message: "Server unavailable" } : undefined;
  type("Gross pay a month", "400000"); fireEvent.click(screen.getByRole("button", { name: "Save pay" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Server unavailable");
  expect(within(screen.getByRole("table")).getByText("₦400,000.00")).toBeInTheDocument();
  await edit("Edit pay for Ada Obi");
  expect(screen.getByLabelText("Gross pay a month")).toHaveValue("400,000");
  fireEvent.click(screen.getByRole("button", { name: "Save pay" }));
  await waitFor(() => expect(saves().map(call => call.body.revision)).toEqual([3, 4]));
});
it("goes back to the last page that has people when the last one empties", async () => {
  let total = 26;
  listing = async page => ({ people: page === 1 ? people : total > 25 ? [person("zed", "Zed Udo")] : [], total });
  show(); await screen.findByRole("table");
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await waitFor(() => row("Edit pay for Zed Udo")); await edit("Edit pay for Zed Udo");
  total = 25; fireEvent.click(screen.getByRole("button", { name: "Save pay" }));
  await waitFor(() => expect(row("Edit pay for Ada Obi")).toBeInTheDocument());
  expect(calls.filter(call => call.url === "payroll/people").map(call => call.params.page)).toEqual([1, 2, 2, 1]);
});
it("marks people who left and makes the last day the thing to set", async () => {
  ready = 0; people = [person("ada", "Ada Obi", { left: true }), person("dayo", "Dayo Eze", { left: true, setup: { ...setup, included: false } })]; show();
  const table = await screen.findByRole("table"), row = (name: string) => within(within(table).getByText(name).closest("tr")!);
  expect(row("Ada Obi").getByText("Left")).toBeInTheDocument(); expect(row("Ada Obi").getByText("Last day missing")).toBeInTheDocument(); expect(screen.getByText("Ready to pay").parentElement).toHaveTextContent("Ready to pay0"); expect(row("Dayo Eze").getByText("Left out")).toBeInTheDocument();
  await edit("Edit pay for Ada Obi");
  expect(screen.getByLabelText("Last day paid")).toHaveFocus(); expect(screen.getByLabelText("Last day paid")).toHaveAccessibleDescription(/Ada Obi has left/);
});
it("warns when the last day of someone who works here has passed, because new payrolls leave them out", async () => {
  ready = 0; people = [person("ada", "Ada Obi", { setup: { ...setup, pay_until: "2026-01-31" } }), person("bola", "Bola Ade", { left: true, setup: { ...setup, pay_until: "2026-01-31" } })]; show();
  const table = await screen.findByRole("table"), row = (name: string) => within(within(table).getByText(name).closest("tr")!);
  expect(row("Ada Obi").getByText("Last day has passed")).toBeInTheDocument(); expect(screen.getByText("Ready to pay").parentElement).toHaveTextContent("Ready to pay0"); expect(row("Bola Ade").getByText("Last day has passed")).toBeInTheDocument();
  await edit("Edit pay for Ada Obi");
  expect(screen.getByLabelText("Last day paid")).toHaveFocus(); expect(screen.getByRole("dialog")).toHaveTextContent("new payrolls leave them out");
});
it("lets an approver read pay but not change it", async () => {
  show("people", { can_prepare: false }); await edit("View pay for Ada Obi");
  expect(screen.getByLabelText("Gross pay a month")).toBeDisabled();
  expect(screen.queryByRole("button", { name: "Save pay" })).not.toBeInTheDocument();
  expect(screen.getByLabelText("Amount a month")).toBeDisabled(); expect(screen.queryByRole("button", { name: /^(Add|Remove) / })).not.toBeInTheDocument();
  fireEvent.click(screen.getAllByRole("button", { name: "Close" })[0]); await edit("View pay for Bola Ade"); expect(screen.getByText("None.")).toBeInTheDocument();
});
it("takes a monthly allowance away and leaves the keyboard on Add allowance", async () => {
  show(); await edit("Edit pay for Ada Obi");
  fireEvent.click(screen.getByRole("button", { name: `Remove ${setup.recurring_items[0].label}` }));
  expect(screen.queryByLabelText("Amount a month")).not.toBeInTheDocument(); expect(screen.getByRole("button", { name: "Add allowance" })).toHaveFocus();
  fireEvent.click(screen.getByRole("button", { name: "Save pay" })); await waitFor(() => expect(saves()[0]?.body.recurring_items).toEqual([]));
});

it("shows both accounts and approves without asking for a reason", async () => {
  show("bank-changes");
  const card = (await screen.findByText("Ada Obi")).closest("li")!;
  expect(within(card).getByText("0123456789")).toBeInTheDocument(); expect(within(card).getByText("9876543210")).toBeInTheDocument();
  const approve = within(card).getByRole("button", { name: "Approve the change for Ada Obi" });
  approve.focus(); fireEvent.click(approve);
  const dialog = await screen.findByRole("alertdialog");
  expect(dialog).toHaveTextContent("ADA N OBI at GTBank, account 9876543210");
  // The card goes at once, before the server's list has caught up, and focus lands on the page heading.
  fireEvent.click(within(dialog).getByRole("button", { name: "Approve change" }));
  expect(await screen.findByText("No bank changes are waiting.")).toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole("heading", { name: "Payroll" })).toHaveFocus());
  expect(calls.find(call => call.method === "post")).toMatchObject({ url: "payroll/bank-changes/c1", body: { action: "approve" } });
});
it("needs a reason to reject, and refreshes when the change is already closed", async () => {
  fail = call => call.method === "post" ? { status: 409, code: "PAYROLL_BANK_CHANGE_CLOSED", message: "Already decided" } : undefined;
  show("bank-changes");
  fireEvent.click(await screen.findByRole("button", { name: "Reject the change for Ada Obi" }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Reject change" }));
  expect(within(dialog).getByRole("alert")).toHaveTextContent("Enter a reason. We email it to Ada Obi."); expect(calls.some(call => call.method === "post")).toBe(false);
  expect(within(dialog).getByLabelText("Reason")).toHaveAttribute("maxlength", "500");
  fireEvent.change(within(dialog).getByLabelText("Reason"), { target: { value: "Not confirmed by phone" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Reject change" }));
  expect(await within(dialog).findByText("Already decided")).toBeInTheDocument();
  expect(calls.find(call => call.method === "post")?.body).toEqual({ action: "reject", reason: "Not confirmed by phone" });
  expect(calls.filter(call => call.url === "payroll/bank-changes")).toHaveLength(2);
});
it("does not let people decide their own change", async () => {
  changes = [{ ...change, can_decide: false }];
  show("bank-changes");
  expect(await screen.findByText(/someone else has to decide it/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Approve/ })).not.toBeInTheDocument();
});

it("refuses a split that isn't 100% and saves basis points with the revision", async () => {
  show("settings");
  type(await screen.findByLabelText("Basic").then(() => "Basic"), "50.5");
  expect(screen.getByText("Total 100.50%, 0.50% too much")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Save settings" }));
  expect(screen.getByLabelText("Basic")).toHaveFocus(); expect(saves()).toEqual([]);
  type("Other", "x"); expect(screen.getByLabelText("Other")).toHaveAccessibleDescription(/^Enter a number\. Total/);
  type("Other", "9.5"); type("Day of the month", "25"); fireEvent.click(screen.getByRole("switch", { name: "Work out pension" }));
  fireEvent.click(screen.getByRole("button", { name: "Save settings" }));
  await waitFor(() => expect(saves()).toEqual([expect.objectContaining({ url: "payroll/settings", body: { split: { basic: 5050, housing: 2000, transport: 2000, other: 950 }, pension_enabled: false, payday: 25, revision: 1 } })]));
  await waitFor(() => expect(screen.getByRole("button", { name: "Save settings" })).toBeDisabled());
});
it("offers the latest settings when someone else saved first", async () => {
  fail = call => call.method === "put" ? { status: 409, code: "PAYROLL_CHANGED", message: "Changed" } : undefined;
  show("settings"); await screen.findByLabelText("Day of the month");
  type("Day of the month", "25"); fireEvent.click(screen.getByRole("button", { name: "Save settings" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Someone else changed these settings");
  organization = { ...settings, payday: 30, revision: 2 };
  fireEvent.click(screen.getByRole("button", { name: "Load the latest" }));
  await waitFor(() => expect(screen.getByLabelText("Day of the month")).toHaveValue("30"));
});
it("shows approvers the settings read-only", async () => {
  show("settings", { can_prepare: false });
  expect(await screen.findByLabelText("Basic")).toBeDisabled();
  expect(screen.queryByRole("button", { name: "Save settings" })).not.toBeInTheDocument();
});
