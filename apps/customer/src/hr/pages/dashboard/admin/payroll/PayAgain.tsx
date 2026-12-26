import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@stechad/ui/badge";
import { Checkbox } from "@stechad/ui/checkbox";
import { Label } from "@stechad/ui/label";
import ReasonDialog from "@stechad/ui/ReasonDialog";
import api from "@stechad/platform-client/apiService";
import { money } from "@stechad/platform-client/contracts/billing";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { monthName } from "../../../../lib/payMonths";
import { people } from "./runText";
import type { PayProblem, PayrollRun, Payslip, RunPage } from "./types";

const PAGE = 100; // the most the server sends at once
type Props = { run: PayrollRun; onSend: (payslipIds: string[], revision: number) => Promise<void>; onClose: () => void };
// Choose whose failed payment is made again. Everyone is chosen at first, or the people already waiting for approval.
export default function PayAgain({ run, onSend, onClose }: Props) {
  const [failed, setFailed] = useState<{ people: Payslip[]; revision: number } | null>(null), [error, setError] = useState("");
  const [picked, setPicked] = useState<string[] | null>(run.pay_again?.payslip_ids ?? null), [missing, setMissing] = useState<PayProblem[]>([]), [nobody, setNobody] = useState(false);
  // Failed payments come first, so these pages hold all of them.
  const pages = Math.max(1, Math.ceil((run.payments?.failed || 0) / PAGE));
  useEffect(() => {
    let gone = false;
    Promise.all(Array.from({ length: pages }, (_, index) => api.get(`payroll/runs/${run.id}`, { page: index + 1, size: PAGE }) as Promise<{ data: RunPage }>)).then(answers => {
      // The oldest version among them: if the payroll moved while they were read, the server refuses it.
      if (!gone) setFailed({ people: answers.flatMap(({ data }) => data.payslips.filter(item => item.payment?.status === "failed")), revision: Math.min(...answers.map(({ data }) => data.run.revision)) });
    }).catch(cause => { if (!gone) setError(getErrorMessage(cause)); });
    return () => { gone = true; };
  }, [run.id, pages]);
  const listed = failed?.people || [], chosen = listed.filter(item => !picked || picked.includes(item.id)).map(item => item.id);
  const pick = (ids: string[]) => { setPicked(ids); setNobody(false); };
  const send = async () => {
    setMissing([]);
    try { await onSend(chosen, failed!.revision); }
    catch (cause) {
      const problems = (cause as { problems?: PayProblem[] } | null)?.problems;
      if (!problems?.length) throw cause;
      setMissing(problems);
      throw new Error(`Nothing was sent. ${problems.map(problem => problem.name).join(", ")} ${problems.length === 1 ? "has" : "have"} no bank account. Ask them to add one on their profile page, or untick them.`);
    }
  };
  return <ReasonDialog title={`Pay again for ${monthName(run.period)}`} requireReason={false} variant="default" action="Send for approval" onConfirm={send} onClose={onClose}
    validate={() => { setNobody(Boolean(failed) && !chosen.length); return chosen.length > 0; }}
    description="They get the same amount again, into the bank account they have now. Someone else has to approve it before any money is sent.">
    <div className="space-y-3 text-sm">
      <p>If an account was wrong, ask the person to change it on their profile page and decide it under <Link to="/admin/payroll/bank-changes" className="font-medium text-primary underline underline-offset-4">Bank changes</Link> first.</p>
      {!failed ? <p role={error ? "alert" : "status"} className={error ? "text-destructive" : ""}>{error || "Loading who was not paid…"}</p> : <fieldset className="min-w-0 space-y-2"><legend className="mb-2 font-medium">Who to pay again</legend>
        {listed.length > 1 && <div className="flex items-center gap-3 px-3"><Checkbox id="again-all" checked={chosen.length === listed.length ? true : chosen.length ? "indeterminate" : false} onCheckedChange={checked => pick(checked === true ? listed.map(item => item.id) : [])} /><Label htmlFor="again-all">All {listed.length} people</Label></div>}
        <ul className="divide-y rounded-md border">{listed.map(({ id, name, net_minor, bank, payment }) => <li key={id} className="flex items-start gap-3 p-3">
          <Checkbox id={`again-${id}`} className="mt-0.5" checked={chosen.includes(id)} aria-describedby={`again-${id}-why`} onCheckedChange={checked => pick(checked === true ? [...chosen, id] : chosen.filter(one => one !== id))} />
          <div className="min-w-0 flex-1"><div className="flex flex-wrap justify-between gap-x-4"><Label htmlFor={`again-${id}`} className="min-w-0 break-words leading-5">{name}</Label><span className="tabular-nums">{money(net_minor)}</span></div>
            <div id={`again-${id}-why`} className="mt-1 space-y-1 text-muted-foreground"><p className="break-words">{bank && <>On this payroll: {bank.bank_name} <span className="whitespace-nowrap tabular-nums">•••• {bank.last4}</span>. </>}{payment?.failure_reason}</p>
              {missing.some(problem => problem.payslip_id === id) && <Badge variant="outline" className="border-amber-600/40 text-amber-700">Bank details missing</Badge>}</div></div>
        </li>)}</ul>
        <p role="status" className="tabular-nums">{people(chosen.length)} chosen, {money(listed.filter(item => chosen.includes(item.id)).reduce((sum, item) => sum + item.net_minor, 0))} before transfer fees.</p>
        {nobody && <p role="alert" className="text-destructive">Choose at least one person.</p>}
      </fieldset>}
    </div>
  </ReasonDialog>;
}
