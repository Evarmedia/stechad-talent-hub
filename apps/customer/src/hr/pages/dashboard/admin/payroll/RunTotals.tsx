import { money } from "@stechad/platform-client/contracts/billing";
import TakeHomeLedger from "./TakeHomeLedger";
import { people } from "./runText";
import type { PayrollRun } from "./types";

export default function RunTotals({ run: { totals, status, payments } }: { run: PayrollRun }) {
  const outside = totals.net_minor - totals.wallet_net_minor, waiting = ["draft", "submitted"].includes(status);
  // What the wallet sends never changes after approval; what FairsurePay charged is known for the payments that went through.
  const fees = waiting ? ", before transfer fees." : !payments ? "." : status === "paid" ? `. FairsurePay charged ${money(payments.fees_minor)}, so ${money(totals.wallet_net_minor + payments.fees_minor)} left the wallet.` : `, before transfer fees. FairsurePay has charged ${money(payments.fees_minor)} for the ${payments.paid} paid so far.`;
  // Some payments failed for good, so only part of the total went out.
  const gone = status === "part_paid" ? payments?.paid_minor : undefined;
  const partly = gone !== undefined && payments && `To ${payments.paid} of ${people(totals.wallet_people)}. ${gone ? `FairsurePay charged ${money(payments.fees_minor)}, so ${money(gone + payments.fees_minor)} left the wallet.` : "Nothing left the wallet."} ${money(totals.wallet_net_minor - gone)} could not be paid.`;
  const cell = "min-w-0 bg-background p-4 md:p-6";
  return <section aria-label="Totals" className="grid gap-px overflow-hidden rounded-lg border bg-border lg:grid-cols-2">
    <dl className="grid min-w-0 gap-px">
      <div className={cell}><dt className="text-sm text-muted-foreground">Take-home pay</dt><dd className="mt-1 break-words text-2xl font-semibold tabular-nums">{money(totals.net_minor)}</dd><dd className="mt-1 text-sm text-muted-foreground">For {people(totals.people)}</dd></div>
      {status !== "cancelled" && <div className={cell}><dt className="text-sm text-muted-foreground">{status === "paid" || partly ? "Paid from the wallet" : waiting ? "The wallet will send" : "The wallet sends"}</dt><dd className="mt-1 break-words text-xl font-semibold tabular-nums">{money(gone ?? totals.wallet_net_minor)}</dd>
        <dd className="mt-1 text-sm text-muted-foreground">{partly || <>To {people(totals.wallet_people)}{fees}</>}{outside !== 0 && ` You pay ${money(outside)} yourself, outside Stechad.`}</dd></div>}
    </dl>
    <div className={cell}><TakeHomeLedger totals={totals} /></div>
  </section>;
}
