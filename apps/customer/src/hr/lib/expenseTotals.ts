// Expense claims can be in different currencies. Totals are kept per currency and never added together.
export type CurrencyTotal = { currency: string; claims: number; amount: number; approved: number };
type Claim = { amount: number | string; currency?: string | null; status: string };
const APPROVED = ['approved', 'receipt verified', 'receipt_verified', 'paid'];

// What the claimant reads. The status itself stays the same, because totals and colours go by it.
export const claimStatus = ({ status, receiptName, receiptUrl }: { status: string; receiptName?: string | null; receiptUrl?: string | null }) =>
  status === 'Receipt Verified' && !receiptName && !receiptUrl ? 'Claim Verified' : status;

export const totalsByCurrency = (claims: Claim[]): CurrencyTotal[] => {
  const totals = new Map<string, CurrencyTotal>();
  for (const claim of claims) {
    const currency = (claim.currency || 'USD').toUpperCase(), amount = Number(claim.amount || 0);
    const row = totals.get(currency) || { currency, claims: 0, amount: 0, approved: 0 };
    row.claims += 1; row.amount += amount;
    if (APPROVED.includes(claim.status.toLowerCase())) row.approved += amount;
    totals.set(currency, row);
  }
  // Most-used currency first, like the server.
  return [...totals.values()].sort((a, b) => b.claims - a.claims || a.currency.localeCompare(b.currency));
};

export const formatAmount = (amount: number, currency: string) => {
  const whole = Math.round(amount * 100) % 100 === 0;
  try {
    return new Intl.NumberFormat('en-NG', { style: 'currency', currency, currencyDisplay: 'narrowSymbol', minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
};

// One formatted amount per currency, or [] when there is nothing to show.
export const formatTotals = (totals: CurrencyTotal[] | undefined, field: 'amount' | 'approved' = 'amount') =>
  (totals || []).filter(row => row[field] !== 0).map(row => formatAmount(row[field], row.currency));
