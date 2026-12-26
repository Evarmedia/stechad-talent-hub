import FileDownload from "../../../../components/FileDownload";
import { monthName } from "../../../../lib/payMonths";

const reports = [
  ["paye", "PAYE", "The tax to pay for each person, with one sheet for each state's tax office."],
  ["pension", "Pension", "What to pay each pension provider, and the housing fund when someone pays into it."],
] as const;
// What an approved payroll owes besides pay. Made from the payslips as they were approved, so a failed payment changes nothing.
export default function RunReports({ period }: { period: string }) {
  const month = monthName(period);
  return <section aria-labelledby="run-reports" className="rounded-lg border">
    <div className="space-y-1 border-b px-4 py-3 md:px-6"><h3 id="run-reports" className="font-semibold">Tax and pension reports</h3><p className="max-w-prose text-sm text-muted-foreground">Excel files with everyone on this payroll, also people paid outside Stechad or whose payment failed: tax and pension are due on their pay.</p></div>
    <ul className="divide-y">{reports.map(([key, name, use]) => <li key={key} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 text-sm md:px-6">
      <div className="min-w-0 flex-1 basis-60"><h4 className="font-medium">{name}</h4><p className="text-muted-foreground">{use}</p></div>
      <FileDownload path={`payroll/reports/${key}?period=${period}`} name={`${name} ${month}.xlsx`} label="Download" of={`the ${name} report for ${month}`} />
    </li>)}</ul>
  </section>;
}
