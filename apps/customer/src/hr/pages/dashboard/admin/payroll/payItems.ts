import { fromMinor, toMinor } from "../../../../lib/money";
import type { RecurringItem } from "./types";

// Allowances and deductions while they are edited: amounts are text and become kobo only when saving.
export type ItemForm = Omit<RecurringItem, "amount_minor"> & { amount: string };
const amountOf = (value: string) => toMinor(value) || 0;
export const itemForms = (items: RecurringItem[]): ItemForm[] => items.map(({ amount_minor, ...item }) => ({ ...item, amount: fromMinor(amount_minor) }));
export const itemsToSend = (items: ItemForm[]): RecurringItem[] => items.map(({ amount, ...item }) => ({ ...item, label: item.label.trim(), amount_minor: amountOf(amount) }));
// Problems by input id, in the order the inputs appear.
export const itemProblems = (items: ItemForm[]) => items.flatMap(item => [
  !item.label.trim() && [`pay-item-${item.id}`, "Enter a name."],
  !amountOf(item.amount) && [`pay-item-${item.id}-amount`, "Enter an amount above 0, up to 1,000,000,000."],
].filter(Boolean) as [string, string][]);
