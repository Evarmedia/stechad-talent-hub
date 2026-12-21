type Duplicate = { expense_claim_id: string; amount: number; currency: string; expense_date: string; category: string; status: string };
export type ReceiptReading = { amount: number | null; currency: string | null; expense_date: string | null; category: string | null; description: string | null; duplicates: Duplicate[] };
export type ReceiptFields = { amount: string; currency: string; expense_date: string; category: string; description: string };

export const money = (amount: number, currency: string) => `${currency} ${amount.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const day = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

// The form change to make. An amount in a currency the form doesn't offer is left out, so it is never
// filed under the wrong currency.
export function receiptPatch(reading: ReceiptReading, currencies: string[]): Partial<ReceiptFields> {
  const patch: Partial<ReceiptFields> = {};
  const unlisted = reading.currency !== null && !currencies.includes(reading.currency);
  if (reading.currency && !unlisted) patch.currency = reading.currency;
  if (reading.amount !== null && !unlisted) patch.amount = String(reading.amount);
  if (reading.expense_date) patch.expense_date = reading.expense_date;
  if (reading.category) patch.category = reading.category;
  if (reading.description) patch.description = reading.description;
  return patch;
}
