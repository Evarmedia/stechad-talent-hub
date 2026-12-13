import { formatTotals, type CurrencyTotal } from '../lib/expenseTotals';

// "₦158,750 · $45": each currency stays whole and the list wraps between currencies, never inside one.
export default function CurrencyTotals({ totals, field = 'amount', empty }: { totals: CurrencyTotal[] | undefined; field?: 'amount' | 'approved'; empty: string }) {
  const values = formatTotals(totals, field);
  if (!values.length) return <>{empty}</>;
  return <span className="flex flex-wrap gap-x-2 tabular-nums">{values.map((value, index) => <span key={value} className="whitespace-nowrap">{value}{index < values.length - 1 && <><span aria-hidden="true" className="ml-2 font-normal text-muted-foreground">·</span><span className="sr-only">, </span></>}</span>)}</span>;
}
