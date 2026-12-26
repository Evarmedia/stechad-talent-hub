import { money } from "@stechad/platform-client/contracts/billing";
import TakeHomeLedger from "./TakeHomeLedger";
import type { PayrollRun } from "./types";

const people = (count: number) => `${count} ${count === 1 ? "person" : "people"}`;
export default function RunTotals({ run: { totals, status } }: { run: PayrollRun }) {
  const outside = totals.net_minor - totals.wallet_net_minor;
  const cell = "min-w-0 bg-background p-4 md:p-6";
  return <section aria-label="Totals" className="grid gap-px overflow-hidden rounded-lg border bg-border lg:grid-cols-2">
    <dl className="grid min-w-0 gap-px">
      <div className={cell}><dt className="text-sm text-muted-foreground">Take-home pay</dt><dd className="mt-1 break-words text-2xl font-semibold tabular-nums">{money(totals.net_minor)}</dd><dd className="mt-1 text-sm text-muted-foreground">For {people(totals.people)}</dd></div>
      {status !== "cancelled" && <div className={cell}><dt className="text-sm text-muted-foreground">{["draft", "submitted"].includes(status) ? "The wallet will send" : "From the wallet"}</dt><dd className="mt-1 break-words text-xl font-semibold tabular-nums">{money(totals.wallet_net_minor)}</dd>
        <dd className="mt-1 text-sm text-muted-foreground">To {people(totals.wallet_people)}, before transfer fees.{outside !== 0 && ` You pay ${money(outside)} yourself, outside Stechad.`}</dd></div>}
    </dl>
    <div className={cell}><TakeHomeLedger totals={totals} /></div>
  </section>;
}
