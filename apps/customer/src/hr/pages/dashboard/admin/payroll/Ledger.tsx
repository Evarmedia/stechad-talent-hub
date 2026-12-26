import { money } from "@stechad/platform-client/contracts/billing";

export type LedgerRow = { label: string; note?: string; amount: number; total?: boolean };
// Lines that add up, like a payslip: names on the left, amounts in one column on the right. A long amount drops below its name on a narrow screen.
export default function Ledger({ label, rows }: { label: string; rows: LedgerRow[] }) {
  return <dl aria-label={label} className="text-sm">{rows.map((row, index) => <div key={index} className={`flex flex-wrap items-baseline justify-between gap-x-4 py-1.5 ${row.total ? "mt-1 border-t pt-2.5 font-semibold" : ""}`}>
    <dt className="min-w-0 break-words">{row.label}{row.note && <span className="ml-2 text-xs font-normal text-muted-foreground">{row.note}</span>}</dt>
    <dd className={`ml-auto max-w-full break-words text-right tabular-nums ${row.total && row.amount < 0 ? "text-destructive" : ""}`}>{money(row.amount)}</dd>
  </div>)}</dl>;
}
