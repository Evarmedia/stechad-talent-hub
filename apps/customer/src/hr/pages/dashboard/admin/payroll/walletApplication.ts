import type { DocumentKind, WalletCompany, WalletDirector, WalletDocument, WithdrawalAccount } from "@stechad/platform-client/contracts/payroll";
import { documentNames } from "@stechad/platform-client/contracts/payroll";
import { fromMinor, toMinor } from "../../../../lib/money";

export type WalletApplication = {
  status: "draft" | "submitted" | "approved" | "rejected"; revision: number;
  company: WalletCompany; director: WalletDirector; withdrawal_account: WithdrawalAccount | null; documents: WalletDocument[]; missing: string[];
  submitted_at: string | null; submitted_by: string | null; decided_at: string | null; rejection_reason: string | null;
  terms_version: number; can_submit: boolean; paid_plan: boolean;
};

export const steps = [["company", "Company"], ["director", "Director"], ["documents", "Documents"], ["account", "Bank account"], ["review", "Review and submit"]] as const;
export type StepKey = typeof steps[number][0];
export const documentKinds = Object.keys(documentNames) as DocumentKind[];
// Everything the server can report as missing: what it is called here, its step, and the control that fills it in.
const field = (step: StepKey, label: string, id: string) => ({ step, label, id });
export const fields: Record<string, { step: StepKey; label: string; id: string }> = {
  legal_name: field("company", "Legal name", "wallet-legal-name"), rc_number: field("company", "RC number", "wallet-rc-number"), tin: field("company", "Tax ID (TIN)", "wallet-tin"),
  address: field("company", "Company address", "wallet-address"), expected_payroll_minor: field("company", "Expected pay a month", "wallet-expected"),
  first_name: field("director", "Director's first name", "wallet-first-name"), last_name: field("director", "Director's last name", "wallet-last-name"), phone: field("director", "Director's phone number", "wallet-phone"),
  email: field("director", "Director's email", "wallet-email"), date_of_birth: field("director", "Director's date of birth", "wallet-birth"), bvn: field("director", "Director's BVN", "wallet-bvn"), nin: field("director", "Director's NIN", "wallet-nin"),
  consent: field("director", "The director's agreement", "wallet-consent"),
  ...Object.fromEntries(documentKinds.map(kind => [kind, field("documents", documentNames[kind], `wallet-${kind}`)])),
  withdrawal_account: field("account", "Company bank account", "bank-code"),
};
export const missingIn = (application: WalletApplication, step: StepKey) => application.missing.filter(key => fields[key]?.step === step);
// Where someone who comes back carries on: the first step with something missing, or the review.
export const firstOpenStep = (application: WalletApplication): StepKey => steps.find(([key]) => missingIn(application, key).length)?.[0] || "review";

// What is typed. A BVN or NIN of null keeps the stored one, which is never sent back to the browser, and REMOVE erases it.
export const REMOVE = "remove";
export type CompanyForm = { legal_name: string; rc_number: string; tin: string; address: string; expected: string };
export type DirectorForm = { first_name: string; last_name: string; phone: string; email: string; date_of_birth: string; bvn: string | null; nin: string | null; consent: boolean };
export const companyForm = (company: WalletCompany): CompanyForm => ({
  legal_name: company.legal_name || "", rc_number: company.rc_number || "", tin: company.tin || "", address: company.address || "", expected: company.expected_payroll_minor ? fromMinor(company.expected_payroll_minor) : "",
});
export const directorForm = (director: WalletDirector): DirectorForm => ({
  first_name: director.first_name || "", last_name: director.last_name || "", phone: director.phone || "", email: director.email || "", date_of_birth: director.date_of_birth || "",
  bvn: director.bvn.set ? null : "", nin: director.nin.set ? null : "", consent: director.consent,
});
const MAX_EXPECTED = 1_000_000_000_000;
export const expectedMinor = (text: string) => toMinor(text, MAX_EXPECTED);
// "+234 803 000 0000" and "0803-000-0000" are the same number, and the server takes the second form without the dashes.
export const phoneDigits = (text: string) => text.replace(/\D/g, "").replace(/^234(?=\d{10}$)/, "0");
const text = (value: string) => value.trim() || null;
export const companyValues = (form: CompanyForm) => ({ legal_name: text(form.legal_name), rc_number: text(form.rc_number), tin: text(form.tin), address: text(form.address), expected_payroll_minor: text(form.expected) && expectedMinor(form.expected) });
// For the server null keeps a stored number and "" erases it.
const number = (value: string | null) => value === REMOVE ? "" : value || null;
export const directorValues = (form: DirectorForm) => ({ first_name: text(form.first_name), last_name: text(form.last_name), phone: text(phoneDigits(form.phone)), email: text(form.email), date_of_birth: form.date_of_birth || null, bvn: number(form.bvn), nin: number(form.nin), consent: form.consent });

// Problems by input id, in the order the inputs appear, so focus goes to the first one. Empty is fine in a draft.
export type Problem = [string, string];
export const checkCompany = (form: CompanyForm) => {
  const problems: Problem[] = [];
  if (form.rc_number.trim() && !/^[a-z0-9 /-]+$/i.test(form.rc_number.trim())) problems.push(["wallet-rc-number", "Use only letters, numbers, spaces, - and /."]);
  if (form.tin.trim() && !/^[\d-]{8,20}$/.test(form.tin.trim())) problems.push(["wallet-tin", "Enter 8 to 20 digits, with or without dashes."]);
  if (form.expected.trim() && !expectedMinor(form.expected)) problems.push(["wallet-expected", "Enter an amount in naira above 0, like 2,500,000."]);
  return problems;
};
export const checkDirector = (form: DirectorForm) => {
  const problems: Problem[] = [];
  if (form.phone.trim() && phoneDigits(form.phone).length !== 11) problems.push(["wallet-phone", "Enter 11 digits, like 08030000000."]);
  if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) problems.push(["wallet-email", "Enter an email address, like name@company.com."]);
  const today = new Date().toISOString().slice(0, 10), eighteen = `${Number(today.slice(0, 4)) - 18}${today.slice(4)}`;
  // The browser reports a half-typed or impossible date (31 February) as empty, which would clear the saved one unnoticed.
  if ((document.getElementById("wallet-birth") as HTMLInputElement | null)?.validity.badInput) problems.push(["wallet-birth", "This isn't a real date. Correct it, or clear it."]);
  else if (form.date_of_birth && form.date_of_birth < "1900-01-01") problems.push(["wallet-birth", "Check the year."]);
  else if (form.date_of_birth > eighteen) problems.push(["wallet-birth", "The director must be at least 18."]);
  for (const key of ["bvn", "nin"] as const) if (form[key] && form[key] !== REMOVE && form[key]?.length !== 11) problems.push([`wallet-${key}`, `A ${key.toUpperCase()} has 11 digits.`]);
  return problems;
};
