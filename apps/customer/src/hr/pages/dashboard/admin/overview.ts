import type { AdminOverview } from "../../../../types/dashboard";
import { formatAmount } from "../../../lib/expenseTotals";
import type { Approval } from "../../../hooks/useApprovals";
import type { PayrollRun } from "./payroll/types";

export type Part = { name: string; value: number; fill: string };
// The chart colours from DESIGN.md, in their fixed order; the last one is light so it can't be taken for teal.
export const PARTS = ["#8B0000", "#475569", "#B45309", "#0F766E", "#D1D5DB"];

export const percent = (part: number, whole: number) => whole ? Math.round((part / whole) * 100) : 0;
export const count = (value: number, one: string, many = `${one}s`) => `${value} ${value === 1 ? one : many}`;
// A date without a time is that calendar day everywhere, so it is never shifted to the device's timezone.
export const shortDate = (value: string) => new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: value.length === 10 ? "UTC" : undefined });
// The first days of the weeks the server counted, as the columns of a chart.
export const weekColumns = (weeks: { from: string; count: number }[]) => weeks.map(({ from, count: value }) => ({ tick: shortDate(from), name: `Week of ${shortDate(from)}`, value }));
export const naira = (minor: number) => formatAmount(Math.round(minor / 100), "NGN");
export const ago = (value: string, now = Date.now()) => {
  const minutes = Math.max(0, Math.floor((now - Date.parse(value)) / 60000));
  return minutes < 60 ? `${minutes}m ago` : minutes < 1440 ? `${Math.floor(minutes / 60)}h ago` : `${Math.floor(minutes / 1440)}d ago`;
};
export const sentence = (key: string) => { const words = key.replace(/[._]/g, " "); return words.charAt(0).toUpperCase() + words.slice(1); };
// Changes to records are logged as "hrprofile.update" with the target "HRProfile", so the target gives the words: "HR profile update".
export const activity = (action: string, target: string) => {
  const key = target.toLowerCase();
  if (!action.startsWith(`${key}.`)) return sentence(action);
  const words = target.replace(/([a-z])([A-Z])|([A-Z])([A-Z][a-z])/g, "$1$3 $2$4").split(" ").map((word, index) => index && !/^[A-Z]+$/.test(word) ? word.toLowerCase() : word);
  return `${words.join(" ")} ${action.slice(key.length + 1).replace(/[._]/g, " ")}`;
};

// The day it is in Lagos, "2026-12-29", like the attendance day on the server.
export const lagosDay = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Africa/Lagos" });
// The next payday from the organization's setting; a month without that day pays on its last day.
export const nextPayday = (payday: number, today = lagosDay()) => {
  const [year, month] = today.split("-").map(Number);
  const on = (offset: number) => { const last = new Date(Date.UTC(year, month + offset, 0)).getUTCDate(); return new Date(Date.UTC(year, month - 1 + offset, Math.min(payday, last))).toISOString().slice(0, 10); };
  return on(0) >= today ? on(0) : on(1);
};
// The parts of gross pay. "Other deductions" is what is left: recurring and one-off deductions on the payslips.
export const payParts = ({ gross_minor, net_minor, paye_minor, pension_employee_minor, nhf_minor }: PayrollRun["totals"]): Part[] =>
  [["Take-home pay", net_minor], ["PAYE tax", paye_minor], ["Pension (staff share)", pension_employee_minor], ["Housing fund", nhf_minor], ["Other deductions", gross_minor - net_minor - paye_minor - pension_employee_minor - nhf_minor]]
    .map(([name, value], index) => ({ name: name as string, value: value as number, fill: PARTS[index] })).filter((part) => part.value > 0);
export const applicationParts = ({ pending, in_progress, accepted, rejected }: NonNullable<AdminOverview["applications"]>): Part[] =>
  [{ name: "Waiting for review", value: pending, fill: PARTS[0] }, { name: "In progress", value: in_progress, fill: PARTS[2] }, { name: "Accepted", value: accepted, fill: PARTS[3] }, { name: "Rejected", value: rejected, fill: PARTS[4] }];

export const typeName: Record<Approval["type"], string> = { leave: "Leave", expense: "Expense", invoice: "Invoice" };
export const approvalMix = (items: Approval[]) => ([["leave", "leave request"], ["expense", "expense"], ["invoice", "invoice"]] as const)
  .map(([type, name]) => [items.filter((item) => item.type === type).length, name] as const).filter(([total]) => total).map(([total, name]) => count(total, name)).join(", ");
export const requestText = ({ title, start_date, end_date, amount, currency }: Approval) =>
  start_date && end_date ? `${title}, ${start_date === end_date ? shortDate(start_date) : `${shortDate(start_date)} to ${shortDate(end_date)}`}` : `${title}, ${formatAmount(amount || 0, currency || "NGN")}`;
