// A person's own working day, week and requests, the same on every dashboard that shows them.
import { useState } from "react";
import { Clock3 } from "lucide-react";
import { Card } from "@stechad/ui/card";
import { cn } from "@stechad/ui/lib/utils";
import { useAuthContext } from "../../../../../hooks/useAuthContext";
import { useRemoteData } from "../../../../../hooks/useRemoteData";
import { useHasPayslips } from "../../../../hooks/usePayroll";
import { monthName } from "../../../../lib/payMonths";
import { personalBasePath } from "../../../../lib/permissions";
import { Figure, Meter, More, Panel, Quiet } from "../../admin/components/overviewParts";
import { count, shortDate } from "../../admin/overview";
import { addDays, headline, leaveOn, requests, useClock, useElapsed, weekday, type AttendanceSummary, type Entry, type Expense, type Holiday, type Leave } from "../myWork";
import IntervalClock from "./IntervalClock";
import { Arrival, ClockIn, ClockOut, Place, State } from "./myWorkParts";

export type OwnWork = { attendance: Entry[]; attendanceSummary: AttendanceSummary; leave: Leave[]; expenses: Expense[]; holidays: Holiday[] };

export function ClockCard({ summary, refresh }: { summary: AttendanceSummary; refresh: () => Promise<void> }) {
  const now = summary.today, clock = useClock(refresh), elapsed = useElapsed(now?.isOpen ? now.clockInAt : null);
  return <Card className={cn("p-5", !now && "border-primary/40")}>{summary.clock?.type === "interval" ? <IntervalClock entry={now} rule={summary.clock} clock={clock} refresh={refresh} wide /> : <>
    <div className="flex flex-wrap items-center gap-4">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary"><Clock3 className="h-5 w-5" aria-hidden /></span>
      <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold">{headline(now)}</h2><Arrival mark={now?.punctuality} /></div><Place className="mt-0.5" /></div>
      {!now ? <ClockIn clock={clock} className="w-full sm:w-auto" /> : now.isOpen && <p className="text-[1.625rem] font-semibold tabular-nums" aria-label="Time clocked in">{elapsed}</p>}
    </div>
    {now?.isOpen && <div className="mt-4 border-t pt-4"><ClockOut clock={clock} /></div>}
  </>}</Card>;
}

export function AttendanceFigure({ month }: { month: AttendanceSummary }) {
  const { user } = useAuthContext();
  return <Figure stacked icon={Clock3} label="Attendance this month" value={month.expectedDays ? `${month.attendanceRate}%` : "–"} to={`${personalBasePath(user)}/attendance`}><span className="mb-1.5 block">{month.expectedDays ? `${month.daysLogged} of ${count(month.expectedDays, "working day")}` : "No working days yet"}</span><Meter value={month.daysLogged} total={month.expectedDays} label="Days logged" className="h-1.5" /></Figure>;
}

// My requests beside This week and the latest payslip.
export function OwnWorkPanels({ own, today }: { own: OwnWork; today: string }) {
  const { user } = useAuthContext(), base = personalBasePath(user);
  const payslip = useRemoteData<{ id: string; period: string; paid_at: string | null }[]>(useHasPayslips() ? "payroll/me/payslips" : null).data?.[0];
  const [filter, setFilter] = useState("All"), all = requests(own.leave, own.expenses).slice(0, 6), rows = all.filter((each) => filter === "All" || each.kind === filter);
  const monday = addDays(today, -((new Date(today).getUTCDay() + 6) % 7));
  const week = Array.from({ length: 5 }, (_, i) => addDays(monday, i)).map((date) => {
    const entry = own.attendance.find((each) => each.date === date), leave = leaveOn(own.leave, date);
    const without = own.holidays.some((each) => each.date === date) ? "Holiday" : leave?.status === "Approved" ? "On leave" : date < today ? "Not logged" : date === today ? "Not yet" : "";
    return { date, entry, without };
  });
  return <div className="grid gap-6 xl:grid-cols-5">
    <Card className="min-w-0 xl:col-span-3">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4"><h2 className="text-base font-semibold">My requests</h2>
        <div className="flex gap-1.5" role="group" aria-label="Show">{["All", "Leave", "Expense"].map((kind) => <button key={kind} type="button" aria-pressed={filter === kind} onClick={() => setFilter(kind)} className={cn("h-8 rounded-full border px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", filter === kind ? "border-primary bg-primary text-white" : "bg-white hover:bg-muted")}>{kind} <span className="font-normal opacity-80">{kind === "All" ? all.length : all.filter((each) => each.kind === kind).length}</span></button>)}</div></div>
      {rows.length ? <ul className="divide-y">{rows.map((each) => <li key={each.id} className="flex items-start gap-4 px-5 py-3.5 text-sm"><div className="min-w-0 flex-1"><p className="font-medium">{each.title}</p>{each.feedback && <p className="mt-0.5 text-text-muted">{each.feedback}</p>}</div><State>{each.status}</State></li>)}</ul> : <div className="px-5 py-4"><Quiet>Leave requests and expense claims you send appear here with their decision.</Quiet></div>}
    </Card>
    <div className="space-y-6 xl:col-span-2">
      <Panel title="This week" link={<More to={`${base}/attendance`}>Attendance</More>}>
        <ul className="space-y-3.5">{week.map(({ date, entry, without }) => <li key={date} className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-3 text-sm">
          <span className={cn(date === today ? "font-semibold text-primary" : "text-text-muted")}>{weekday(date)}</span>
          {entry?.workedMinutes ? <Meter value={Math.min(entry.workedMinutes, 600)} total={600} label={`${weekday(date, "long")}, ${entry.workedDuration}`} /> : <span className="h-px bg-border" />}
          <span className="min-w-[5rem] text-right tabular-nums">{entry?.isOpen ? "Clocked in" : entry?.workedDuration || <span className="text-text-muted">{entry?.status || without}</span>}</span>
        </li>)}</ul>
      </Panel>
      {payslip && <Panel title="Latest payslip" link={<More to={`${base}/payslips`}>Payslips</More>}><p className="text-lg font-semibold">{monthName(payslip.period)}</p>{payslip.paid_at && <p className="mt-0.5 text-sm text-text-muted">Paid {shortDate(payslip.paid_at)}</p>}</Panel>}
    </div>
  </div>;
}
