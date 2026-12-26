import { Link } from "react-router-dom";
import { Progress } from "@stechad/ui/progress";
import { date } from "@stechad/platform-client/contracts/billing";
import { amberBox, holdTitle, people } from "./runText";
import type { PayrollRun } from "./types";

// A payroll that is being paid: how far it is, and why it waits when it is on hold. Payments can also wait without a hold,
// while FairsurePay can't be reached, so nothing here says that money is moving. The page reads it again by itself.
export default function RunProgress({ run: { hold, payments, totals } }: { run: PayrollRun }) {
  const { total, paid, failed, unfinished } = payments || { total: totals.wallet_people, paid: 0, failed: 0, unfinished: totals.wallet_people };
  return <section aria-labelledby="progress" className="space-y-4 rounded-lg border p-4 md:p-6">
    <div><h3 id="progress" className="font-semibold">{hold ? holdTitle(hold) : `Payments to ${people(total)}`}</h3>{!hold && <p className="mt-1 max-w-prose text-sm text-muted-foreground">They are sent by themselves, and this page keeps up with them. While FairsurePay can't be reached, the ones not sent yet wait. Whoever submitted and approved this payroll is told when it is done.</p>}</div>
    {hold && <div className={amberBox}><p className="font-medium">{hold.code === "unconfirmed" ? "Since" : "On hold since"} {date(hold.since)}</p><p className="max-w-prose break-words">{hold.reason}</p>{hold.code !== "unconfirmed" && <p className="max-w-prose">Paying goes on by itself once this is solved.{hold.code === "wallet_short" && <> <Link to="/admin/payroll/wallet" className="font-medium text-primary underline underline-offset-4">Add money to the wallet</Link></>}</p>}</div>}
    <Progress aria-hidden="true" className="h-2 bg-muted" value={total ? (paid + failed) / total * 100 : 100} />
    <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-md border bg-border">{([["Paid", paid], ["Failed", failed], ["Left", unfinished]] as const).map(([label, count]) => <div key={label} className="min-w-0 bg-background p-3"><dt className="text-sm text-muted-foreground">{label}</dt><dd className="text-xl font-semibold tabular-nums">{count}<span className="sr-only"> of {people(total)}</span></dd></div>)}</dl>
  </section>;
}
