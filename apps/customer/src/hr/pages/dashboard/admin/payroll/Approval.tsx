import type { ComponentProps } from "react";
import { Link } from "react-router-dom";
import { date, money } from "@stechad/platform-client/contracts/billing";
import { monthName } from "../../../../lib/payMonths";
import ApprovalPanel from "./ApprovalPanel";
import { PeopleToFix } from "./RunProblems";
import { people, whoName } from "./runText";
import type { PayrollRun, Payslip, RunApproval } from "./types";

function NewAccounts({ payslips }: { payslips: Payslip[] }) {
  return <ul aria-label="People to pay again" className="divide-y rounded-md border">{payslips.map(({ id, name, net_minor, bank, payment }) => <li key={id} className="grid gap-x-6 gap-y-1 p-3 text-sm sm:grid-cols-[minmax(0,1fr)_auto]">
    <div className="min-w-0"><p className="break-words font-medium">{name}</p>
      <p className="break-words">{bank ? <>Into {bank.bank_name} <span className="whitespace-nowrap tabular-nums">•••• {bank.last4}</span>, {bank.account_name}</> : "No bank account"}</p>
      {payment?.failure_reason && <p className="break-words text-muted-foreground">Last time: {payment.failure_reason}</p>}</div>
    <p className="font-medium tabular-nums">{money(net_minor)}</p>
  </li>)}</ul>;
}

type Props = Pick<ComponentProps<typeof ApprovalPanel>, "ready" | "lastCode" | "heading" | "onMoved" | "onRefresh"> & {
  run: PayrollRun; own: boolean; canApprove: boolean;
  onOpen: (person: { payslip_id: string; name: string }, opener: HTMLElement) => void;
  onApproved: (run: PayrollRun) => void;
};
// A payroll, or a Pay again, that waits for approval.
export default function Approval({ run, own, canApprove, onOpen, ...panel }: Props) {
  const month = monthName(run.period), again = run.pay_again;
  return <ApprovalPanel<RunApproval, PayrollRun> {...panel} path={`payroll/runs/${run.id}`} revision={run.revision} thing="payroll" title={again ? "Approve paying again" : `Approve ${month}`}
    asked={again && `${whoName(again.by)} asked to pay ${people(again.payslip_ids.length)} again, ${date(again.at)}.`}
    meaning={again ? "Nobody is paid again until this is approved." : `Nobody is paid and nothing can be changed until this is approved.${own ? " Pull it back if you need to change something." : canApprove ? ` If something is wrong, return it and tell ${whoName(run.preparer)} what to change.` : ""}`}
    describe={({ run: { revision }, transfers, net_minor, payslips }) => ({
      revision, sends: transfers > 0, line: { label: `Take-home pay for ${people(transfers)}`, amount: net_minor }, left: "Left after paying",
      more: <>{!transfers && <p className="text-sm">Nothing leaves the wallet: everyone is paid outside Stechad or takes nothing home. Approving finishes this payroll.</p>}{payslips && <NewAccounts payslips={payslips} />}</>,
      confirm: { title: again ? `Approve paying again for ${month}` : `Approve ${month}`, description: transfers ? "Money is sent as soon as you confirm, and STECHAD can't call it back." : "Confirm to finish this payroll.", action: transfers ? `Send ${money(net_minor)} to ${people(transfers)}` : "Approve payroll" },
    })}
    solve={({ code, message, people: about }) => <>
      {code.startsWith("wallet_") && code !== "wallet_unreachable" && <p><Link to="/admin/payroll/wallet" className="font-medium text-primary underline underline-offset-4">{code === "wallet_short" ? "Add money to the wallet" : "Open the wallet"}</Link></p>}
      {about.length > 0 && <PeopleToFix label={message} people={about} fixes={[["payslip", "Open payslip"]]} onFix={(_, person, opener) => onOpen(person, opener)} />}</>} />;
}
