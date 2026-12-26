import type { PayrollRun, Payslip, RunApproval } from "./types";

// Examples A and E of the backend's docs/payroll-examples.md: ₦300,000 a month, with and without a ₦300,000 bonus.
export const exampleA: Payslip = {
  id: "s-ada", user_id: "ada", name: "Ada Obi", employee_id: "STE0001", job_title: "Engineer", left: false, tax_state: "Lagos", tax_id: null, pension_provider: null, pension_pin: null,
  monthly_gross_minor: 30000000, bank: { bank_name: "Access Bank", last4: "6789", account_name: "ADA OBI" }, paid_outside: false, one_off_items: [], days_override: null, days: { employed: 31, in_month: 31 },
  earnings: [["basic", "Basic salary", 15000000], ["housing", "Housing allowance", 6000000], ["transport", "Transport allowance", 6000000], ["other", "Other allowance", 3000000]].map(([key, label, amount_minor]) => ({ key, label, amount_minor, taxable: true })) as Payslip["earnings"],
  deductions: [{ key: "paye", label: "PAYE tax", amount_minor: 3261200 }, { key: "pension", label: "Pension (your 8%)", amount_minor: 2160000 }],
  gross_minor: 30000000, paye_minor: 3261200, pension_employee_minor: 2160000, pension_employer_minor: 2700000, nhf_minor: 0, net_minor: 24578800,
  tax: { effective_from: "2026-01", taxable_minor: 30000000, rent_relief_minor: 0, annual_chargeable_minor: 334080000, annual_tax_minor: 39134400, monthly_tax_minor: 3261200, one_off_tax_minor: 0, minimum_wage_exempt: false, bands: [{ rate: 0, amount_minor: 80000000, tax_minor: 0 }, { rate: 15, amount_minor: 220000000, tax_minor: 33000000 }, { rate: 18, amount_minor: 34080000, tax_minor: 6134400 }] },
  paid_at: null, payment: null, revision: 4,
};
const bonus = { id: "b1", kind: "allowance" as const, label: "Bonus", amount_minor: 30000000, taxable: true };
export const exampleE: Payslip = { ...exampleA, one_off_items: [bonus], earnings: [...exampleA.earnings, { key: "one_off", label: "Bonus", amount_minor: 30000000, taxable: true }], deductions: [{ key: "paye", label: "PAYE tax", amount_minor: 8661200 }, exampleA.deductions[1]], gross_minor: 60000000, paye_minor: 8661200, net_minor: 49178800, tax: { ...exampleA.tax, taxable_minor: 60000000, one_off_tax_minor: 5400000 }, revision: 5 };
export const someone = (id: string, name: string, extra: Partial<Payslip> = {}): Payslip => ({ ...exampleA, id: `s-${id}`, user_id: id, name, employee_id: id.toUpperCase(), ...extra });
export const me = { user_id: "me", name: "Samira Bello" }, tunde = { user_id: "tunde", name: "Tunde Ola" };
export const draft: PayrollRun = {
  id: "r1", period: "2026-12", status: "draft", revision: 7, created_at: "2026-12-20T09:00:00Z", created_by: me, preparer: null, submitted_at: null, returned: null, approver: null, approved_at: null, hold: null, payments: null, pay_again: null,
  totals: { people: 3, gross_minor: 90000000, paye_minor: 9783600, pension_employee_minor: 6480000, pension_employer_minor: 8100000, nhf_minor: 0, net_minor: 73736400, wallet_people: 2, wallet_net_minor: 49157600 },
};
export const submitted = (by: typeof me): PayrollRun => ({ ...draft, status: "submitted", preparer: by, submitted_at: "2026-12-22T09:00:00Z" });
// What approving `run` would send, with enough in the wallet.
export const approvalOf = (run: PayrollRun, extra: Partial<RunApproval> = {}): RunApproval => ({
  run, payslips: null, transfers: 2, net_minor: 49157600, fees_minor: 10000, total_minor: 49167600, balance_minor: 60000000, shortfall_minor: 0, blockers: [], may_approve: true, why_not: null, ...extra,
});
