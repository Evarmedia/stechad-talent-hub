import { money } from "@stechad/platform-client/contracts/billing";
import Ledger from "./Ledger";
import type { PayrollRun } from "./types";

const people = (count: number) => `${count} ${count === 1 ? "person" : "people"}`;
export default function RunTotals({ run: { totals, status } }: { run: PayrollRun }) {
  const outside = totals.people - totals.wallet_people;
  // Loans and other deductions have no total of their own; they are what is left between gross and take-home.
  const other = totals.gross_minor - totals.paye_minor - totals.pension_employee_minor - totals.nhf_minor - totals.net_minor;
  const cell = "min-w-0 bg-background p-4 md:p-6";
  return <section aria-label="Totals" className="grid gap-px overflow-hidden rounded-lg border bg-border lg:grid-cols-2">
    <dl className="grid min-w-0 gap-px">
      <div className={cell}><dt className="text-sm text-muted-foreground">Take-home pay</dt><dd className="mt-1 break-words text-2xl font-semibold tabular-nums">{money(totals.net_minor)}</dd><dd className="mt-1 text-sm text-muted-foreground">For {people(totals.people)}</dd></div>
      <div className={cell}><dt className="text-sm text-muted-foreground">{["draft", "submitted"].includes(status) ? "The wallet will send" : "From the wallet"}</dt><dd className="mt-1 break-words text-xl font-semibold tabular-nums">{money(totals.wallet_net_minor)}</dd>
        <dd className="mt-1 text-sm text-muted-foreground">To {people(totals.wallet_people)}, before transfer fees.{outside > 0 && ` You pay ${people(outside)} yourself: ${money(totals.net_minor - totals.wallet_net_minor)}.`}</dd></div>
    </dl>
    <div className={cell}>
      <Ledger label="From gross pay to take-home pay" rows={[
        { label: "Gross pay", amount: totals.gross_minor },
        { label: "PAYE tax", amount: 0 - totals.paye_minor },
        { label: "Pension from pay", amount: 0 - totals.pension_employee_minor },
        { label: "National Housing Fund (NHF)", amount: 0 - totals.nhf_minor },
        ...(other ? [{ label: "Loans and other deductions", amount: 0 - other }] : []),
        { label: "Take-home pay", amount: totals.net_minor, total: true },
      ]} />
      <div className="mt-4 rounded-md bg-muted px-3 py-1.5"><Ledger label="On top of gross pay" rows={[{ label: "Employer pension", note: "Paid by the organization on top", amount: totals.pension_employer_minor }]} /></div>
    </div>
  </section>;
}
