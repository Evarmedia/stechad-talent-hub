import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import api from "@stechad/platform-client/apiService";
import { PayrollContext, type PayrollStatus } from "../../../../hooks/usePayroll";
import { payMonths, monthName, offeredMonth } from "../../../../lib/payMonths";
import Payroll from "./Payroll";
import PayrollRunPage from "./Run";
import PayrollRuns from "./Runs";
import type { PayProblem, PayrollPerson, PayrollRun, Payslip, RunPage } from "./types";

vi.mock("../../../../../hooks/useAuthContext", () => ({ useAuthContext: () => ({ user: { user_id: "me" } }) }));
const saveFile = vi.hoisted(() => vi.fn());
vi.mock("../../../../lib/saveFile", () => ({ saveFile }));

// Examples A and E of the backend's docs/payroll-examples.md: ₦300,000 a month, with and without a ₦300,000 bonus.
const exampleA: Payslip = {
  id: "s-ada", user_id: "ada", name: "Ada Obi", employee_id: "STE0001", job_title: "Engineer", left: false, tax_state: "Lagos", tax_id: null, pension_provider: null, pension_pin: null,
  monthly_gross_minor: 30000000, bank: { bank_name: "Access Bank", last4: "6789", account_name: "ADA OBI" }, paid_outside: false, one_off_items: [], days_override: null, days: { employed: 31, in_month: 31 },
  earnings: [["basic", "Basic salary", 15000000], ["housing", "Housing allowance", 6000000], ["transport", "Transport allowance", 6000000], ["other", "Other allowance", 3000000]].map(([key, label, amount_minor]) => ({ key, label, amount_minor, taxable: true })) as Payslip["earnings"],
  deductions: [{ key: "paye", label: "PAYE tax", amount_minor: 3261200 }, { key: "pension", label: "Pension (your 8%)", amount_minor: 2160000 }],
  gross_minor: 30000000, paye_minor: 3261200, pension_employee_minor: 2160000, pension_employer_minor: 2700000, nhf_minor: 0, net_minor: 24578800,
  tax: { effective_from: "2026-01", taxable_minor: 30000000, rent_relief_minor: 0, annual_chargeable_minor: 334080000, annual_tax_minor: 39134400, monthly_tax_minor: 3261200, one_off_tax_minor: 0, minimum_wage_exempt: false, bands: [{ rate: 0, amount_minor: 80000000, tax_minor: 0 }, { rate: 15, amount_minor: 220000000, tax_minor: 33000000 }, { rate: 18, amount_minor: 34080000, tax_minor: 6134400 }] },
  paid_at: null, payment: null, revision: 4,
};
const bonus = { id: "b1", kind: "allowance" as const, label: "Bonus", amount_minor: 30000000, taxable: true };
const exampleE: Payslip = { ...exampleA, one_off_items: [bonus], earnings: [...exampleA.earnings, { key: "one_off", label: "Bonus", amount_minor: 30000000, taxable: true }], deductions: [{ key: "paye", label: "PAYE tax", amount_minor: 8661200 }, exampleA.deductions[1]], gross_minor: 60000000, paye_minor: 8661200, net_minor: 49178800, tax: { ...exampleA.tax, taxable_minor: 60000000, one_off_tax_minor: 5400000 }, revision: 5 };
const someone = (id: string, name: string, extra: Partial<Payslip> = {}): Payslip => ({ ...exampleA, id: `s-${id}`, user_id: id, name, employee_id: id.toUpperCase(), ...extra });
const me = { user_id: "me", name: "Samira Bello" }, tunde = { user_id: "tunde", name: "Tunde Ola" };
const draft: PayrollRun = {
  id: "r1", period: "2026-12", status: "draft", revision: 7, created_at: "2026-12-20T09:00:00Z", created_by: me, preparer: null, submitted_at: null, returned: null, approver: null, approved_at: null, hold: null, payments: null, pay_again: null,
  totals: { people: 3, gross_minor: 90000000, paye_minor: 9783600, pension_employee_minor: 6480000, pension_employer_minor: 8100000, nhf_minor: 0, net_minor: 73736400, wallet_people: 2, wallet_net_minor: 49157600 },
};
const submitted = (by: typeof me): PayrollRun => ({ ...draft, status: "submitted", preparer: by, submitted_at: "2026-12-22T09:00:00Z" });
const problem = (code: string, id: string, name: string): PayProblem => ({ user_id: id, payslip_id: `s-${id}`, name, code, message: `The server says ${code}` });

type Call = { url: string; method: string; body: Record<string, unknown>; params: Record<string, unknown>; headers: Record<string, unknown> };
type Refusal = { status: number; code: string; message: string } | undefined;
let calls: Call[], page: RunPage, everyone: Payslip[], runs: PayrollRun[], reply: (call: Call) => unknown, fail: (call: Call) => Refusal, wait: (call: Call) => Promise<void> | undefined;
const status: PayrollStatus = { enabled: true, included: true, can_prepare: true, can_approve: true, is_payee: true, wallet: null };
const personOf = ({ user_id, name, left }: Payslip): PayrollPerson => ({ user_id, name, email: `${user_id}@example.test`, employee_id: null, job_title: null, department: null, avatar: null, left, setup: null, bank: { status: "missing", bank_name: null, last4: null, account_name: null } });
beforeEach(() => {
  api.setToken("payroll"); api.setOrganization("a"); saveFile.mockClear();
  calls = []; fail = () => undefined; wait = () => undefined; reply = () => ({ ...page.run, revision: page.run.revision + 1 });
  everyone = [exampleA, someone("bola", "Bola Ade"), someone("chi", "Chi Eze", { paid_outside: true, bank: null })];
  page = { run: draft, payslips: everyone, total: 3, problems: [], out_of_date: false }; runs = [draft];
  api.api.defaults.adapter = async config => {
    const call = { url: (config.url || "").replace(/^\/+/, ""), method: config.method || "get", body: config.data ? JSON.parse(config.data) : {}, params: config.params || {}, headers: { ...config.headers } };
    calls.push(call); await wait(call);
    const refused = fail(call);
    if (refused) throw { config, response: { status: refused.status, data: { success: false, code: refused.code, message: refused.message } } };
    if (call.url.endsWith("/pdf")) return { config, data: new Blob(["%PDF"]), status: 200, statusText: "OK", headers: {} };
    const search = String(call.params.search || "").toLowerCase();
    const data = call.method !== "get" ? reply(call)
      : call.url === "payroll/runs" ? { runs, total: runs.length }
        : call.url === "payroll/people" ? { people: everyone.map(personOf).filter(item => item.name.toLowerCase().includes(search)), total: 1, summary: {} }
          : call.url === "payroll/settings" ? { split: { basic: 5000, housing: 2000, transport: 2000, other: 1000 }, pension_enabled: true, payday: 28, revision: 1 }
            : search ? { ...page, payslips: everyone.filter(item => item.name.toLowerCase().includes(search)), total: 1 } : page;
    return { config, data: { success: true, data }, status: 200, statusText: "OK", headers: {} };
  };
});
const Go = () => { const navigate = useNavigate(); return <button onClick={() => navigate("/admin/payroll/runs/r2")}>Follow a notice</button>; };
const show = (path = "runs/r1", access: Partial<PayrollStatus> = {}) => render(<MemoryRouter initialEntries={[`/admin/payroll/${path}`]}><Go /><PayrollContext.Provider value={{ data: { ...status, ...access }, loading: false, error: "", reload: () => {} }}>
  <Routes><Route path="/admin/payroll" element={<Payroll />}><Route path="runs" element={<PayrollRuns />} /><Route path="runs/:id" element={<PayrollRunPage />} /></Route></Routes>
</PayrollContext.Provider></MemoryRouter>);
const heading = (name = "December 2026") => screen.findByRole("heading", { name });
const press = (name: string | RegExp, within_: HTMLElement = document.body) => fireEvent.click(within(within_).getByRole("button", { name }));
const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const sent = (method = "post") => calls.filter(call => call.method === method);
const openPayslip = async (name = "Ada Obi") => { fireEvent.click(within(await screen.findByRole("table")).getByRole("button", { name: `Open payslip for ${name}` })); return screen.findByRole("dialog"); };

it("lists each month with its status, people and take-home total", async () => {
  runs = [draft, { ...draft, id: "r0", period: "2026-11", status: "part_paid" }, { ...draft, id: "rx", period: "2026-11", status: "cancelled" }];
  show("runs");
  const table = await screen.findByRole("table", { name: "Payrolls" }), rows = within(table).getAllByRole("row").slice(1);
  expect(rows.map(row => row.textContent)).toEqual([expect.stringMatching(/^December 2026Started .* by Samira BelloDraft3₦737,364\.00$/), expect.stringContaining("Partly paid"), expect.stringContaining("Cancelled")]);
  expect(within(table).getByRole("link", { name: "December 2026" })).toHaveAttribute("href", "/admin/payroll/runs/r1");
  expect(within(screen.getByRole("navigation", { name: "Payroll" })).getAllByRole("link").map(link => link.textContent)).toEqual(["Payrolls", "People and pay", "Bank changes", "Wallet", "Settings"]);
});
it("offers the next free month, starts it and opens it", async () => {
  const [next, current] = payMonths(); runs = [{ ...draft, period: current }, { ...draft, id: "rx", period: next, status: "cancelled" }];
  reply = () => ({ ...draft, id: "r9" });
  show("runs"); fireEvent.click(await screen.findByRole("button", { name: "New payroll" }));
  const dialog = await screen.findByRole("alertdialog");
  expect(within(dialog).getByLabelText("Month")).toHaveValue(offeredMonth([current])); expect(within(dialog).getByLabelText("Month")).toHaveValue(next);
  expect(within(dialog).getByRole("option", { name: `${monthName(current)} (already started)` })).toBeDisabled();
  press("Start payroll", dialog);
  await waitFor(() => expect(calls.some(call => call.url === "payroll/runs/r9")).toBe(true));
  expect(sent()).toEqual([expect.objectContaining({ url: "payroll/runs", body: { period: next } })]);
});
it("says when someone else has just started that month, and reads the list again", async () => {
  runs = []; fail = call => call.method === "post" ? { status: 409, code: "PAYROLL_RUN_EXISTS", message: "There is already a payroll for December 2026" } : undefined;
  show("runs"); fireEvent.click(await screen.findByRole("button", { name: "New payroll" })); press("Start payroll", await screen.findByRole("alertdialog"));
  expect(await screen.findByText("There is already a payroll for December 2026")).toBeInTheDocument();
  await waitFor(() => expect(calls.filter(call => call.url === "payroll/runs" && call.method === "get")).toHaveLength(2));
});
it("lets people who only approve read the list but not start a payroll", async () => {
  runs = []; show("runs", { can_prepare: false });
  expect(await screen.findByText(/No payrolls yet/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "New payroll" })).not.toBeInTheDocument();
});
it("shows a payroll that can't be loaded with another try", async () => {
  fail = () => ({ status: 404, code: "PAYROLL_RUN_NOT_FOUND", message: "Payroll not found" }); show();
  expect(await screen.findByRole("alert")).toHaveTextContent("Payroll not found"); expect(screen.getByRole("link", { name: "All payrolls" })).toHaveAttribute("href", "/admin/payroll/runs");
  fail = () => undefined; press("Try again"); expect(await heading()).toBeInTheDocument();
});

it("adds up from gross to take-home, with what the wallet sends and the employer's pension apart", async () => {
  page.run = { ...draft, totals: { ...draft.totals, net_minor: 73236400 } }; show(); await heading();
  const totals = screen.getByRole("region", { name: "Totals" });
  expect(within(totals).getByLabelText("From gross pay to take-home pay")).toHaveTextContent("Gross pay₦900,000.00PAYE tax-₦97,836.00Pension from pay-₦64,800.00National Housing Fund (NHF)₦0.00Loans and other deductions-₦5,000.00Take-home pay₦732,364.00");
  expect(totals).toHaveTextContent("The wallet will send₦491,576.00To 2 people, before transfer fees. You pay ₦240,788.00 yourself, outside Stechad.");
  expect(within(totals).getByLabelText("Cost to the organization on top")).toHaveTextContent("₦81,000.00");
});
it("opens the fix for each problem, even for someone on another page of the table", async () => {
  const bola = someone("bola", "Bola Ade", { bank: null }), dayo = someone("dayo", "Dayo Eze", { left: true });
  everyone = [exampleA, bola, dayo];
  Object.assign(page, { payslips: [exampleA], total: 3, problems: [problem("missing_pay", "ada", "Ada Obi"), problem("missing_bank", "bola", "Bola Ade"), problem("missing_last_day", "dayo", "Dayo Eze"), problem("new_code", "ada", "Ada Obi")] });
  show();
  const list = await screen.findByRole("region", { name: "4 things to fix before this can be submitted" });
  expect(list).toHaveTextContent("Ask them to open their profile page and add one under Bank details");
  expect(list).toHaveTextContent("The server says new_code");
  expect(screen.getByRole("button", { name: "Submit for approval" })).toBeDisabled(); expect(screen.getByRole("button", { name: "Submit for approval" })).toHaveAccessibleDescription("Fix what is listed below, then submit.");
  const opener = within(list).getByRole("button", { name: "Open payslip for Bola Ade" }); fireEvent.click(opener);
  expect(await screen.findByRole("switch", { name: "Paid outside Stechad" })).toBeInTheDocument();
  expect(screen.getByRole("dialog", { name: "Payslip for Bola Ade" })).toHaveTextContent("No bank account yet");
  press("Close", screen.getAllByRole("dialog")[0].querySelector("form")!); await waitFor(() => expect(opener).toHaveFocus());
  press("Set last day for Dayo Eze", list);
  expect(await screen.findByLabelText("Last day paid")).toHaveFocus(); expect(screen.getByRole("dialog")).toHaveTextContent("Dayo Eze has left.");
  press("Cancel"); await waitFor(() => expect(within(list).getByRole("button", { name: "Set last day for Dayo Eze" })).toHaveFocus());
  press("Set pay for Ada Obi", list);
  await screen.findByLabelText("Gross pay a month"); expect(screen.getByRole("dialog", { name: "Pay for Ada Obi" })).toBeInTheDocument();
  type("Gross pay a month", "300000"); reply = call => call.body; press("Save pay");
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(sent("put").at(-1)).toMatchObject({ url: "payroll/people/ada", body: { gross_minor: 30000000 } });
  // The payroll is read again, because saved pay makes the draft out of date.
  await waitFor(() => expect(calls.filter(call => call.url === "payroll/runs/r1" && !call.params.search).length).toBeGreaterThan(1));
});
it("keeps a long list of problems short until asked", async () => {
  page.problems = Array.from({ length: 40 }, (_, index) => problem("missing_bank", `p${index}`, `Person ${index}`)); show();
  const list = await screen.findByRole("list", { name: "No bank account" });
  expect(within(list).getAllByRole("listitem")).toHaveLength(5);
  press(/^Show all 40/); expect(within(list).getAllByRole("listitem")).toHaveLength(40);
});
it("gives people who only approve the figures, with nothing to change in a draft", async () => {
  Object.assign(page, { problems: [problem("missing_pay", "ada", "Ada Obi")], out_of_date: true }); show("runs/r1", { can_prepare: false }); await heading();
  expect(screen.getByText(/Someone who prepares payroll has to fix it/)).toBeInTheDocument(); expect(screen.getByText(/Someone who prepares payroll has to refresh it/)).toBeInTheDocument();
  for (const name of ["Submit for approval", "Cancel payroll", "Refresh payroll", "Set pay for Ada Obi"]) expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
  await openPayslip(); expect(screen.queryByRole("button", { name: "Save payslip" })).not.toBeInTheDocument(); expect(screen.queryByLabelText("Days to pay")).not.toBeInTheDocument();
});

it("refreshes an out-of-date draft with its revision before it can be submitted", async () => {
  page.out_of_date = true; show(); await heading();
  expect(screen.getByRole("button", { name: "Submit for approval" })).toBeDisabled();
  reply = () => { page = { ...page, out_of_date: false, run: { ...draft, revision: 8 } }; return page.run; };
  press("Refresh payroll");
  await waitFor(() => expect(screen.queryByText("This draft is out of date")).not.toBeInTheDocument());
  expect(sent()).toEqual([expect.objectContaining({ url: "payroll/runs/r1/refresh", body: { revision: 7 } })]);
  expect(await heading()).toHaveFocus(); await waitFor(() => expect(screen.getByRole("button", { name: "Submit for approval" })).toBeEnabled());
});
it("shows the totals before submitting, then waits for someone else without offering to approve", async () => {
  show(); await heading(); press("Submit for approval");
  const dialog = await screen.findByRole("alertdialog", { name: "Submit December 2026?" });
  expect(dialog).toHaveTextContent("Take-home pay₦737,364.00"); expect(dialog).toHaveTextContent("The wallet will sendBefore transfer fees₦491,576.00"); expect(sent()).toEqual([]);
  // The answer to the submission is shown at once, even while the page is read again.
  reply = () => ({ ...submitted(me), revision: 8 }); press("Submit for approval", dialog);
  expect(await screen.findByText("You submitted this payroll, so someone else has to approve it.")).toBeInTheDocument();
  expect(sent()).toEqual([expect.objectContaining({ url: "payroll/runs/r1/submit", body: { revision: 7 } })]);
  expect(screen.getByText("Waiting for approval")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^Approve/ })).not.toBeInTheDocument(); expect(screen.queryByRole("button", { name: "Submit for approval" })).not.toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole("heading", { name: "December 2026" })).toHaveFocus());
});
it.each(["PAYROLL_CHANGED", "PAYROLL_WRONG_STATUS", "PAYROLL_OUT_OF_DATE", "PAYROLL_HAS_PROBLEMS"])("does nothing on %s and shows the latest before another try", async code => {
  fail = call => call.method === "post" ? { status: 409, code, message: "Refused" } : undefined;
  show(); await heading(); press("Submit for approval"); const dialog = await screen.findByRole("alertdialog");
  page = { ...page, run: { ...draft, revision: 9 } }; press("Submit for approval", dialog);
  expect(await screen.findByRole("alert")).toHaveTextContent("Nothing was done, because this payroll changed while you had it open.");
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("The latest is shown now")); expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  fail = () => undefined; press("Submit for approval"); press("Submit for approval", await screen.findByRole("alertdialog"));
  await waitFor(() => expect(sent().at(-1)?.body.revision).toBe(9));
});
it("keeps the dialog open with the reason when submitting fails otherwise", async () => {
  fail = call => call.method === "post" ? { status: 500, code: "X", message: "Payroll request failed. Try again." } : undefined;
  show(); await heading(); press("Submit for approval"); press("Submit for approval", await screen.findByRole("alertdialog"));
  expect(await within(screen.getByRole("alertdialog")).findByRole("alert")).toHaveTextContent("Payroll request failed. Try again.");
});
it("lets an approver return someone else's payroll, with a reason", async () => {
  page.run = submitted(tunde); show("runs/r1", { can_prepare: false }); await heading();
  expect(screen.getByText("Someone other than Tunde Ola has to approve this payroll.")).toBeInTheDocument();
  for (const name of [/^Approve/, "Pull back", "Cancel payroll"]) expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
  press("Return to preparer"); const dialog = await screen.findByRole("alertdialog");
  press("Return payroll", dialog); expect(sent()).toEqual([]); expect(within(dialog).getByLabelText("Reason")).toHaveAccessibleDescription("Say what to change."); expect(within(dialog).getByLabelText("Reason")).toHaveAttribute("maxlength", "500");
  fireEvent.change(within(dialog).getByLabelText("Reason"), { target: { value: "Check Bola's days" } }); press("Return payroll", dialog);
  await waitFor(() => expect(sent()).toEqual([expect.objectContaining({ url: "payroll/runs/r1/return", body: { revision: 7, reason: "Check Bola's days" } })]));
});
it("lets the preparer pull their own payroll back without a reason, and someone who only prepares nothing more than cancel", async () => {
  page.run = submitted(me); const view = show("runs/r1", { can_approve: false }); await heading();
  expect(screen.queryByRole("button", { name: "Return to preparer" })).not.toBeInTheDocument();
  press("Pull back"); press("Pull back", await screen.findByRole("alertdialog"));
  await waitFor(() => expect(sent()).toEqual([expect.objectContaining({ url: "payroll/runs/r1/return", body: { revision: 7 } })])); view.unmount();
  page.run = submitted(tunde); show("runs/r1", { can_approve: false }); await heading();
  for (const name of ["Pull back", "Return to preparer"]) expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Cancel payroll" })).toBeInTheDocument();
});
it("shows the preparer why a payroll came back", async () => {
  page.run = { ...draft, preparer: me, submitted_at: "2026-12-22T09:00:00Z", returned: { by: tunde, at: "2026-12-23T09:00:00Z", reason: "Check Bola's days" } }; show();
  expect(await screen.findByRole("region", { name: "Why it was returned" })).toHaveTextContent("Tunde Ola returned this payrollCheck Bola's days");
});
it("cancels only after confirming, and a cancelled payroll can't be changed", async () => {
  show(); await heading(); press("Cancel payroll"); const dialog = await screen.findByRole("alertdialog");
  expect(within(dialog).getByRole("button", { name: "Keep payroll" })).toBeInTheDocument(); expect(sent()).toEqual([]);
  reply = () => ({ ...draft, status: "cancelled", revision: 8 }); press("Cancel payroll", dialog);
  expect(await screen.findByText(/This payroll was cancelled/)).toBeInTheDocument(); expect(screen.getByRole("region", { name: "Totals" })).not.toHaveTextContent(/wallet|yourself/);
  for (const name of ["Cancel payroll", "Submit for approval"]) expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
});
it("starts from nothing when a notice opens another payroll", async () => {
  show(); await heading(); page = { ...page, run: { ...draft, id: "r2", period: "2026-11" } };
  press("Follow a notice"); expect(screen.queryByRole("heading", { name: "December 2026" })).not.toBeInTheDocument(); expect(await heading("November 2026")).toBeInTheDocument();
});

it("searches this payroll, and steps back when the last page empties", async () => {
  Object.assign(page, { total: 26, out_of_date: true }); show(); await heading(); press("Next");
  await waitFor(() => expect(calls.at(-1)?.params).toEqual({ page: 2, size: 25 })); await screen.findByText(/Page 2 of 2/);
  reply = () => { page = { ...page, payslips: [], total: 25, out_of_date: false, run: { ...draft, revision: 8 } }; return page.run; }; press("Refresh payroll");
  await waitFor(() => expect(calls.at(-1)?.params).toEqual({ page: 1, size: 25 }));
  everyone = []; type("Search people in this payroll", "zed"); expect(await screen.findByText("Nobody matches “zed”.")).toBeInTheDocument();
});
it("marks who left, what is wrong and who takes home less than nothing", async () => {
  page.payslips = [someone("dayo", "Dayo Eze", { left: true, net_minor: -1400800 })]; page.problems = [problem("negative_net", "dayo", "Dayo Eze")]; show();
  const row = within(await screen.findByRole("table")).getByText("Dayo Eze").closest("tr")!;
  expect(row).toHaveTextContent("LeftBelow zero"); expect(row).toHaveTextContent("-₦14,008.00");
});

it("explains the tax step by step, with one-off pay on its own", async () => {
  page.payslips = [exampleE]; show(); const sheet = await openPayslip();
  expect(within(sheet).getByLabelText("Taxed in a normal month")).toHaveTextContent("Taxable pay this monthWithout one-off pay₦300,000.00Pension-₦21,600.00Taxed in a normal month₦278,400.00");
  expect(within(sheet).getByLabelText("Taxed for the year")).toHaveTextContent("12 months of ₦278,400.00₦3,340,800.00Taxed for the year₦3,340,800.00");
  expect(within(sheet).getByLabelText("Tax for the year")).toHaveTextContent("First ₦800,000.00 at 0%₦0.00Next ₦2,200,000.00 at 15%₦330,000.00Next ₦340,800.00 at 18%₦61,344.00Tax for the year₦391,344.00");
  expect(within(sheet).getByLabelText("PAYE this month")).toHaveTextContent("A twelfth of the year's tax₦32,612.00Extra tax on ₦300,000.00 of one-off payAll charged this month₦54,000.00PAYE this month₦86,612.00");
  expect(within(sheet).getByLabelText("Deductions")).toHaveTextContent("PAYE tax-₦86,612.00Pension (8%)-₦21,600.00Take-home pay₦491,788.00");
});
it("says why there is no PAYE at the minimum wage", async () => {
  page.payslips = [{ ...exampleA, tax: { ...exampleA.tax, taxable_minor: 7000000, minimum_wage_exempt: true } }]; show();
  expect(await openPayslip()).toHaveTextContent("No PAYE this month. Taxable pay of ₦70,000.00 is not above the national minimum wage.");
});
it("says the yearly amount stops at zero when rent relief is more than the pay", async () => {
  page.payslips = [{ ...exampleA, tax: { ...exampleA.tax, rent_relief_minor: 350000000, annual_chargeable_minor: 0, annual_tax_minor: 0, monthly_tax_minor: 0, bands: [] } }]; show();
  expect(within(await openPayslip()).getByLabelText("Taxed for the year")).toHaveTextContent("12 months of ₦278,400.00₦3,340,800.00Rent relief20% of yearly rent, up to a limit-₦3,500,000.00Taxed for the yearNever goes below zero₦0.00");
});
it("saves this month's changes with the payslip's own revision and shows the new take-home", async () => {
  show(); const sheet = await openPayslip();
  expect(within(sheet).getByRole("button", { name: "Save payslip" })).toBeDisabled();
  press("Add allowance", sheet); type("Allowance name", " Bonus "); type("Amount", "300000"); type("Days to pay", "0");
  reply = () => ({ payslip: { ...exampleE, days_override: 0 }, run: { ...draft, revision: 8 } }); press("Save payslip", sheet);
  await waitFor(() => expect(within(sheet).getAllByText("₦491,788.00").length).toBeGreaterThan(0));
  expect(sent("put")).toEqual([expect.objectContaining({ url: "payroll/runs/r1/payslips/s-ada", body: { one_off_items: [{ id: expect.any(String), kind: "allowance", label: "Bonus", amount_minor: 30000000, taxable: true }], days_override: 0, paid_outside: false, revision: 4 } })]);
  // The page still holds the older payslip until it is read again; the saved one stays.
  expect(within(sheet).getByRole("button", { name: "Save payslip" })).toBeDisabled(); expect(screen.getByLabelText("Allowance name")).toHaveValue("Bonus");
});
it("catches wrong days and unnamed items before sending", async () => {
  show(); const sheet = await openPayslip(); type("Days to pay", "32"); press("Add deduction", sheet); press("Save payslip", sheet);
  expect(screen.getByLabelText("Days to pay")).toHaveFocus(); expect(screen.getByLabelText("Days to pay")).toHaveAccessibleDescription("Enter a whole number from 0 to 31, or leave it blank.");
  expect(within(sheet).getByText("Enter a name.")).toBeInTheDocument(); expect(sent("put")).toEqual([]);
});
it("keeps what was typed when someone else saved first, until the latest is asked for", async () => {
  fail = call => call.method === "put" ? { status: 409, code: "PAYROLL_CHANGED", message: "Changed" } : undefined;
  show(); const sheet = await openPayslip(); type("Days to pay", "20"); press("Save payslip", sheet);
  expect(await within(sheet).findByRole("alert")).toHaveTextContent("Someone else changed this payslip"); expect(screen.getByLabelText("Days to pay")).toHaveValue("20"); expect(within(sheet).getByRole("button", { name: "Save payslip" })).toBeDisabled();
  page = { ...page, payslips: [{ ...exampleA, days_override: 15, revision: 6 }] }; press("Load the latest", sheet);
  await waitFor(() => expect(screen.getByLabelText("Days to pay")).toHaveValue("15")); expect(within(sheet).queryByRole("alert")).not.toBeInTheDocument();
});
it("turns the payslip read-only when the payroll was submitted meanwhile", async () => {
  fail = call => call.method === "put" ? { status: 409, code: "PAYROLL_WRONG_STATUS", message: "This can't be done while the payroll is submitted. Reload to see the latest." } : undefined;
  show(); const sheet = await openPayslip(); type("Days to pay", "20");
  // A colleague added a bonus and submitted: only that pay may show now, not the figures this sheet was opened with.
  page = { ...page, run: { ...submitted(tunde), revision: 8 }, payslips: [exampleE] }; press("Save payslip", sheet);
  await waitFor(() => expect(screen.queryByLabelText("Days to pay")).not.toBeInTheDocument()); expect(within(sheet).getByRole("alert")).toHaveTextContent("while the payroll is submitted");
  expect(within(sheet).getAllByText("₦491,788.00")).toHaveLength(2); expect(within(sheet).queryByText("₦245,788.00")).not.toBeInTheDocument();
});
it("says nothing was saved when the payroll was submitted while the latest was loading", async () => {
  fail = call => call.method === "put" ? { status: 409, code: "PAYROLL_CHANGED", message: "Changed" } : undefined;
  show(); const sheet = await openPayslip(); type("Days to pay", "20"); page = { ...page, run: { ...submitted(tunde), revision: 8 }, payslips: [exampleE] }; press("Save payslip", sheet);
  await waitFor(() => expect(screen.queryByLabelText("Days to pay")).not.toBeInTheDocument());
  expect(within(sheet).getByRole("alert")).toHaveTextContent("Nothing was saved, because this payroll is no longer a draft."); expect(within(sheet).getAllByText("₦491,788.00")).toHaveLength(2);
});
it.each([["PAYROLL_CHANGED", "Someone else changed this payslip", [exampleE]], ["PAYROLL_PAYSLIP_NOT_FOUND", "Ada Obi is no longer in this payroll.", []]])("reads the payroll again on %s, keeping what was typed", async (code, message, payslips) => {
  fail = call => call.method === "put" ? { status: 409, code, message: "Refused" } : undefined;
  show(); const sheet = await openPayslip(); type("Days to pay", "20");
  everyone = payslips; page = { ...page, run: { ...draft, revision: 8, totals: { ...draft.totals, net_minor: 98336400 } }, payslips, total: payslips.length }; press("Save payslip", sheet);
  expect(await within(sheet).findByRole("alert")).toHaveTextContent(message);
  await waitFor(() => expect(screen.getAllByText("₦983,364.00").length).toBeGreaterThan(0)); expect(sheet).toBeInTheDocument(); expect(screen.getByLabelText("Days to pay")).toHaveValue("20");
  press("Cancel", sheet); await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  if (payslips.length) expect(within(screen.getByRole("table")).getByText("₦491,788.00")).toBeInTheDocument(); else expect(screen.queryByText("Ada Obi")).not.toBeInTheDocument();
});
it("keeps the sheet and what is typed when a save moves the person to another page", async () => {
  const bola = someone("bola", "Bola Ade", { bank: null }), fixed = { ...bola, paid_outside: true, revision: 5 };
  everyone = [bola]; Object.assign(page, { payslips: [bola], total: 26, problems: [problem("missing_bank", "bola", "Bola Ade")] }); show();
  fireEvent.click(within(await screen.findByRole("region", { name: /1 thing/ })).getByRole("button", { name: "Open payslip for Bola Ade" }));
  fireEvent.click(await screen.findByRole("switch", { name: "Paid outside Stechad" }));
  let release: (() => void) | undefined; wait = call => call.params.search ? new Promise(resolve => { release = resolve; }) : undefined;
  reply = () => { everyone = [fixed]; page = { ...page, payslips: [exampleA], problems: [], run: { ...draft, revision: 8 } }; return { payslip: fixed, run: page.run }; };
  press("Save payslip"); await waitFor(() => expect(release).toBeDefined());
  type("Days to pay", "20"); release!(); await screen.findByRole("switch", { name: "Paid outside Stechad", checked: true });
  await waitFor(() => expect(within(screen.getByRole("dialog")).queryByText("Loading…")).not.toBeInTheDocument()); expect(screen.getByLabelText("Days to pay")).toHaveValue("20");
});
it("downloads a payslip with the sign-in and organization, and says when it can't", async () => {
  show(); const sheet = await openPayslip(); press(/^Download PDF/, sheet);
  await waitFor(() => expect(saveFile).toHaveBeenCalledWith(expect.any(Blob), "Payslip Ada Obi December 2026.pdf"));
  expect(calls.at(-1)).toMatchObject({ url: "payroll/payslips/s-ada/pdf", headers: { Authorization: "Bearer payroll", "X-Organization-Id": "a" } });
  fail = () => ({ status: 404, code: "PAYROLL_PAYSLIP_NOT_FOUND", message: "Payslip not found" }); press(/^Download PDF/, sheet);
  expect(await within(sheet).findByRole("alert")).toHaveTextContent("Payslip not found"); expect(saveFile).toHaveBeenCalledTimes(1);
});
