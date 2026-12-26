import type { Split } from "../../../../lib/money";

// A payslip's one-off items have the same shape.
export type RecurringItem = { id: string; kind: "allowance" | "deduction"; label: string; amount_minor: number; taxable: boolean };
export type PaySetup = {
  gross_minor: number; included: boolean; paid_outside: boolean; annual_rent_minor: number; nhf_enabled: boolean;
  tax_state: string | null; tax_id: string | null; pension_provider: string | null; pension_pin: string | null;
  recurring_items: RecurringItem[]; pay_from: string | null; pay_until: string | null; revision: number;
};
export type PayrollPerson = {
  user_id: string; name: string; email: string; employee_id: string | null; job_title: string | null; department: string | null; avatar: string | null;
  left: boolean; // no longer in the organization, but can still be paid
  setup: PaySetup | null;
  bank: { status: "missing" | "pending" | "active"; bank_name: string | null; last4: string | null; account_name: string | null };
};
export type PeoplePage = { people: PayrollPerson[]; total: number; summary: { people: number; ready: number; missing_pay: number; missing_bank: number; monthly_gross_minor: number } };
export type OrganizationPay = { split: Split; pension_enabled: boolean; payday: number; revision: number };
export type Account = { bank_name: string; account_number: string; account_name: string };
export type BankChange = { id: string; user_id: string; name: string; email: string; requested_at: string; can_decide: boolean; old: Account | null; new: Account };

type Who = { user_id: string; name: string } | null;
export type RunStatus = "draft" | "submitted" | "paying" | "paid" | "part_paid" | "cancelled";
// One month's payroll. The API calls it a run; people only ever read "payroll".
export type PayrollRun = {
  id: string; period: string; status: RunStatus; revision: number;
  totals: { people: number; gross_minor: number; paye_minor: number; pension_employee_minor: number; pension_employer_minor: number; nhf_minor: number; net_minor: number; wallet_people: number; wallet_net_minor: number };
  created_at: string; created_by: Who; preparer: Who; submitted_at: string | null; returned: { by: Who; at: string; reason: string | null } | null;
  approver: Who; approved_at: string | null; // the latest approval
  hold: { code: string; reason: string; since: string } | null; // why paying is not getting on; `reason` is shown as it is
  // People, each by their latest payment. `paid_minor` is what reached them, without fees; an older server doesn't send it.
  payments: { total: number; paid: number; failed: number; unfinished: number; fees_minor: number; paid_minor?: number } | null;
  pay_again: { by: Who; at: string; payslip_ids: string[] } | null; // failed payments to make again, waiting for approval
};
export type RunsPage = { runs: PayrollRun[]; total: number };
export type Payment = { status: "queued" | "sending" | "pending" | "succeeded" | "failed"; attempt: number; fee_minor: number | null; failure_reason: string | null; sent_at: string | null; settled_at: string | null };
export type Payslip = {
  id: string; user_id: string; name: string; employee_id: string | null; job_title: string | null; left: boolean;
  tax_state: string | null; tax_id: string | null; pension_provider: string | null; pension_pin: string | null;
  monthly_gross_minor: number; bank: { bank_name: string; last4: string; account_name: string } | null;
  paid_outside: boolean; one_off_items: RecurringItem[]; days_override: number | null; days: { employed: number; in_month: number };
  earnings: { key: string; label: string; amount_minor: number; taxable: boolean }[]; deductions: { key: string; label: string; amount_minor: number }[];
  gross_minor: number; paye_minor: number; pension_employee_minor: number; pension_employer_minor: number; nhf_minor: number; net_minor: number;
  tax: { effective_from: string; taxable_minor: number; rent_relief_minor: number; annual_chargeable_minor: number; annual_tax_minor: number; monthly_tax_minor: number; one_off_tax_minor: number; minimum_wage_exempt: boolean; bands: { rate: number; amount_minor: number; tax_minor: number }[] };
  paid_at: string | null; payment: Payment | null; revision: number;
};
export type PayProblem = { user_id: string; payslip_id: string; name: string; code: string; message: string };
// What approving would send, with the wallet as it is now.
export type ApprovalAnswer = {
  fees_minor: number; total_minor: number; balance_minor: number | null; shortfall_minor: number | null;
  blockers: Blocker[]; may_approve: boolean; why_not: { code: string; message: string } | null;
};
export type RunApproval = ApprovalAnswer & {
  run: PayrollRun; payslips: Payslip[] | null; // only for a Pay again: the people to pay, with their account now
  transfers: number; net_minor: number;
};
// Money from the wallet back to the company bank account.
export type Withdrawal = {
  id: string; status: "waiting" | "cancelled" | "sending" | "succeeded" | "failed"; amount_minor: number; fee_minor: number | null; account: Account;
  asked_by: Who; asked_at: string; approved_by: Who; approved_at: string | null; settled_at: string | null; failure_reason: string | null; revision: number;
};
export type WithdrawalApproval = ApprovalAnswer & { withdrawal: Withdrawal };
export type Blocker = { code: string; message: string; people: Pick<PayProblem, "user_id" | "payslip_id" | "name">[] };
export type RunPage = { run: PayrollRun; payslips: Payslip[]; total: number; problems: PayProblem[]; out_of_date: boolean };
