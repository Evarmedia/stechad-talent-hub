import { money } from "@stechad/platform-client/contracts/billing";

export type LedgerRow = { label: string; note?: string; amount: number; total?: boolean };
// Lines that add up, like a payslip: names on the left, amounts in one column on the right. Long names wrap inside their own column.
export default function Ledger({ label, rows }: { label: string; rows: LedgerRow[] }) {
  return <dl aria-label={label} className="text-sm">{rows.map((row, index) => <div key={index} className={`grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 py-1.5 ${row.total ? "mt-1 border-t pt-2.5 font-semibold" : ""}`}>
    <dt className="break-words"><span className="mr-2">{row.label}</span>{row.note && <span className="inline-block text-xs font-normal text-muted-foreground">{row.note}</span>}</dt>
    <dd className={`whitespace-nowrap text-right tabular-nums ${row.total && row.amount < 0 ? "text-destructive" : ""}`}>{money(row.amount)}</dd>
  </div>)}</dl>;
}
