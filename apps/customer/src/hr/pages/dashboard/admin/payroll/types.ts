import type { Split } from "../../../../lib/money";

export type RecurringItem = { id: string; kind: "allowance" | "deduction"; label: string; amount_minor: number; taxable: boolean };
export type PaySetup = {
  gross_minor: number; included: boolean; paid_outside: boolean; annual_rent_minor: number; nhf_enabled: boolean;
  tax_state: string | null; tax_id: string | null; pension_provider: string | null; pension_pin: string | null;
  recurring_items: RecurringItem[]; pay_from: string | null; pay_until: string | null; revision: number;
};
export type PayrollPerson = {
  user_id: string; name: string; email: string; employee_id: string | null; job_title: string | null; department: string | null; avatar: string | null;
  setup: PaySetup | null;
  bank: { status: "missing" | "pending" | "active"; bank_name: string | null; last4: string | null; account_name: string | null };
};
export type PeoplePage = { people: PayrollPerson[]; total: number; summary: { people: number; ready: number; missing_pay: number; missing_bank: number; monthly_gross_minor: number } };
export type OrganizationPay = { split: Split; pension_enabled: boolean; payday: number; revision: number };
type Account = { bank_name: string; account_number: string; account_name: string };
export type BankChange = { id: string; user_id: string; name: string; email: string; requested_at: string; can_decide: boolean; old: Account | null; new: Account };
