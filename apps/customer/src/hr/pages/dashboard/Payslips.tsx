import { Button } from "@stechad/ui/button";
import { date, money } from "@stechad/platform-client/contracts/billing";
import ServerDataState from "../../../components/ServerDataState";
import { useRemoteData } from "../../../hooks/useRemoteData";
import FileDownload from "../../components/FileDownload";
import { monthName } from "../../lib/payMonths";

type OwnPayslip = { id: string; period: string; gross_minor: number; net_minor: number; paid_outside: boolean; paid_at: string | null };
// The signed-in person's own payslips, for staff, project managers and admins. It works without the plan and with payroll off.
export default function Payslips() {
  const { data, error, reload } = useRemoteData<OwnPayslip[]>("payroll/me/payslips");
  if (!data) return <ServerDataState title="Payslips" error={error} onRetry={reload} />;
  return <div className="min-w-0 space-y-6 p-4 md:p-8">
    <div><h1 className="text-2xl font-bold text-primary">Payslips</h1><p className="mt-1 text-sm text-muted-foreground">Your pay for each month, once it is paid. Only you and the people who run payroll can see this.</p></div>
    {error && <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive"><p>{error}</p><Button size="sm" variant="outline" onClick={reload}>Try again</Button></div>}
    {!data.length ? <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">No payslips yet. Each month's payslip appears here once you are paid.</p>
      : <ul aria-label="Your payslips" className="max-w-4xl divide-y rounded-lg border">{data.map(payslip => { const month = monthName(payslip.period); return <li key={payslip.id} className="grid gap-x-6 gap-y-3 p-4 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] sm:items-center md:px-6">
        <div className="min-w-0"><h2 className="font-semibold">{month}</h2><p className="text-sm text-muted-foreground">{payslip.paid_outside ? "Paid by your organization, outside Stechad" : payslip.paid_at ? `Paid into your bank account, ${date(payslip.paid_at)}` : ""}</p></div>
        <dl className="min-w-0 sm:text-right"><dt className="text-xs text-muted-foreground">Take-home pay</dt><dd className="break-words font-semibold tabular-nums">{money(payslip.net_minor)}</dd><dd className="break-words text-xs tabular-nums text-muted-foreground">From {money(payslip.gross_minor)} gross</dd></dl>
        <FileDownload path={`payroll/me/payslips/${payslip.id}/pdf`} name={`Payslip ${month}.pdf`} of={`of your ${month} payslip`} />
      </li>; })}</ul>}
  </div>;
}
