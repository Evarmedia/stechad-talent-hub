import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, Clock3, ReceiptText, TrendingUp, Wallet } from "lucide-react";
import { Button } from "@stechad/ui/button";
import { Card } from "@stechad/ui/card";
import { cn } from "@stechad/ui/lib/utils";
import ServerDataState from "../../../../components/ServerDataState";
import { useRemoteData } from "../../../../hooks/useRemoteData";
import CurrencyTotals from "../../../components/CurrencyTotals";
import { useHasPayslips } from "../../../hooks/usePayroll";
import type { CurrencyTotal } from "../../../lib/expenseTotals";
import { monthName } from "../../../lib/payMonths";
import { Figure, Meter, More, Panel, Quiet } from "../admin/components/overviewParts";
import { count, shortDate } from "../admin/overview";
import IntervalClock from "./components/IntervalClock";
import { Arrival, ClockIn, ClockOut, Place, State } from "./components/myWorkParts";
import { addDays, headline, holidayName, leaveOn, longDate, requests, until, useClock, useElapsed, useFollow, weekday, type AttendanceSummary, type Entry, type Expense, type Holiday, type Leave } from "./myWork";

type Kpi = { id: string; title: string; currentPeriod: { label: string }; currentAppraisal: { overallScore: number } | null; latestScore: number | null };
type Home = {
  summary: { kpiScore: string; expenseTotals: CurrencyTotal[] };
  attendance: Entry[]; attendanceSummary: AttendanceSummary;
  leave: Leave[]; leaveBalance: { allowance: number; used: number; remaining: number };
  expenses: Expense[]; kpis: Kpi[]; holidays: Holiday[]; user: { name: string; today: string };
};
type Payslip = { id: string; period: string; paid_at: string | null };

export default function StaffDashboard() {
  const home = useRemoteData<Home>("staff/dashboard"), { refresh } = home;
  const payslips = useRemoteData<Payslip[]>(useHasPayslips() ? "payroll/me/payslips" : null);
  useFollow(refresh);
  if (!home.data) return <ServerDataState title="Dashboard" error={home.error} onRetry={home.reload} />;
  return <Dashboard home={home.data} payslip={payslips.data?.[0]} refresh={refresh} />;
}

function Dashboard({ home, payslip, refresh }: { home: Home; payslip?: Payslip; refresh: () => Promise<void> }) {
  const { attendanceSummary: month, leaveBalance, summary } = home, { today } = home.user, now = month.today;
  const clock = useClock(refresh), elapsed = useElapsed(now?.isOpen ? now.clockInAt : null);
  const [filter, setFilter] = useState("All"), all = requests(home.leave, home.expenses).slice(0, 6), rows = all.filter((each) => filter === "All" || each.kind === filter);
  const waiting = home.expenses.filter((each) => each.status === "Pending").length;
  const monday = addDays(today, -((new Date(today).getUTCDay() + 6) % 7)), coming = home.holidays.filter((each) => each.date >= today);
  const week = Array.from({ length: 5 }, (_, i) => addDays(monday, i)).map((date) => {
    const entry = home.attendance.find((each) => each.date === date), leave = leaveOn(home.leave, date);
    const without = home.holidays.some((each) => each.date === date) ? "Holiday" : leave?.status === "Approved" ? "On leave" : date < today ? "Not logged" : date === today ? "Not yet" : "";
    return { date, entry, without };
  });
  return <div className="mx-auto max-w-[90rem] space-y-6 p-4 md:p-8">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><h1 className="text-2xl font-bold tracking-tight text-primary">Welcome, {home.user.name.split(" ")[0]}</h1><p className="mt-1 text-sm text-text-muted">{longDate(today)}</p></div>
      <div className="flex flex-wrap gap-2"><Button asChild variant="outline"><Link to="/dashboard/staff/leave"><CalendarDays aria-hidden />Request leave</Link></Button><Button asChild variant="outline"><Link to="/dashboard/staff/expenses"><ReceiptText aria-hidden />Submit expense</Link></Button></div>
    </div>

    {month.clock?.type === "interval" ? <Card className={cn("p-5", !now && "border-primary/40")}><IntervalClock entry={now} rule={month.clock} clock={clock} refresh={refresh} wide /></Card> : <Card className={cn("p-5", !now && "border-primary/40")}>
      <div className="flex flex-wrap items-center gap-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary"><Clock3 className="h-5 w-5" aria-hidden /></span>
        <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold">{headline(now)}</h2><Arrival mark={now?.punctuality} /></div><Place className="mt-0.5" /></div>
        {!now ? <ClockIn clock={clock} className="w-full sm:w-auto" /> : now.isOpen && <p className="text-[1.625rem] font-semibold tabular-nums" aria-label="Time clocked in">{elapsed}</p>}
      </div>
      {now?.isOpen && <div className="mt-5 border-t pt-5"><ClockOut clock={clock} /></div>}
    </Card>}

    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      <Figure stacked icon={Clock3} label="Attendance this month" value={month.expectedDays ? `${month.attendanceRate}%` : "–"} to="/dashboard/staff/attendance"><span className="mb-1.5 block">{month.expectedDays ? `${month.daysLogged} of ${count(month.expectedDays, "working day")}` : "No working days yet"}</span><Meter value={month.daysLogged} total={month.expectedDays} label="Days logged" className="h-1.5" /></Figure>
      <Figure stacked icon={CalendarDays} label="Leave left" value={count(leaveBalance.remaining, "day")} to="/dashboard/staff/leave"><span className="mb-1.5 block">{leaveBalance.used} of {leaveBalance.allowance} used</span><Meter value={leaveBalance.used} total={leaveBalance.allowance} label="Leave used" className="h-1.5" /></Figure>
      <Figure stacked icon={Wallet} label="Expenses approved" value={<span className={summary.expenseTotals.length > 1 ? "text-lg sm:text-xl" : "max-sm:text-xl"}><CurrencyTotals totals={summary.expenseTotals} field="approved" empty="None yet" /></span>} to="/dashboard/staff/expenses">{waiting ? `${count(waiting, "recent claim")} waiting` : "No recent claims waiting"}</Figure>
      <Figure stacked icon={TrendingUp} label="KPI score" value={summary.kpiScore} to="/dashboard/staff/kpis">{home.kpis.length ? `${home.kpis.filter((kpi) => kpi.latestScore !== null).length} of ${count(home.kpis.length, "KPI")} scored` : "No KPIs assigned yet"}</Figure>
    </div>

    <div className="grid gap-6 xl:grid-cols-5">
      <Card className="min-w-0 xl:col-span-3">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4"><h2 className="text-base font-semibold">My requests</h2>
          <div className="flex gap-1.5" role="group" aria-label="Show">{["All", "Leave", "Expense"].map((kind) => <button key={kind} type="button" aria-pressed={filter === kind} onClick={() => setFilter(kind)} className={cn("h-8 rounded-full border px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", filter === kind ? "border-primary bg-primary text-white" : "bg-white hover:bg-muted")}>{kind} <span className="font-normal opacity-80">{kind === "All" ? all.length : all.filter((each) => each.kind === kind).length}</span></button>)}</div></div>
        {rows.length ? <ul className="divide-y">{rows.map((each) => <li key={each.id} className="flex items-start gap-4 px-5 py-3.5 text-sm"><div className="min-w-0 flex-1"><p className="font-medium">{each.title}</p>{each.feedback && <p className="mt-0.5 text-text-muted">{each.feedback}</p>}</div><State>{each.status}</State></li>)}</ul> : <div className="px-5 py-4"><Quiet>Leave requests and expense claims you send appear here with their decision.</Quiet></div>}
      </Card>
      <div className="space-y-6 xl:col-span-2">
        <Panel title="This week" link={<More to="/dashboard/staff/attendance">Attendance</More>}>
          <ul className="space-y-3.5">{week.map(({ date, entry, without }) => <li key={date} className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-3 text-sm">
            <span className={cn(date === today ? "font-semibold text-primary" : "text-text-muted")}>{weekday(date)}</span>
            {entry?.workedMinutes ? <Meter value={Math.min(entry.workedMinutes, 600)} total={600} label={`${weekday(date, "long")}, ${entry.workedDuration}`} /> : <span className="h-px bg-border" />}
            <span className="min-w-[5rem] text-right tabular-nums">{entry?.isOpen ? "Clocked in" : entry?.workedDuration || <span className="text-text-muted">{entry?.status || without}</span>}</span>
          </li>)}</ul>
        </Panel>
        {payslip && <Panel title="Latest payslip" link={<More to="/dashboard/staff/payslips">Payslips</More>}><p className="text-lg font-semibold">{monthName(payslip.period)}</p>{payslip.paid_at && <p className="mt-0.5 text-sm text-text-muted">Paid {shortDate(payslip.paid_at)}</p>}</Panel>}
      </div>
    </div>

    <div className="grid gap-6 xl:grid-cols-2">
      <Panel title="My KPIs" link={<More to="/dashboard/staff/kpis">KPIs</More>}>
        {home.kpis.length ? <ul className="space-y-4">{home.kpis.slice(0, 5).map((kpi) => <li key={kpi.id} className="text-sm"><div className="mb-1.5 flex justify-between gap-3"><span className="font-medium">{kpi.title}</span><span className="tabular-nums">{kpi.currentAppraisal ? `${kpi.currentAppraisal.overallScore}%` : <span className="text-text-muted">Not scored</span>}</span></div><Meter value={kpi.currentAppraisal?.overallScore || 0} total={100} label={kpi.title} className="h-1.5" /><p className="mt-1.5 text-xs text-text-muted">{kpi.currentPeriod.label}</p></li>)}</ul> : <Quiet>Your KPIs appear here once they are assigned.</Quiet>}
      </Panel>
      <Panel title="Upcoming holidays" link={<More to="/dashboard/staff/holidays">Calendar</More>}>
        {coming.length ? <ul className="divide-y text-sm">{coming.slice(0, 4).map((each) => <li key={each.holiday_id} className="flex justify-between gap-3 py-2.5 first:pt-0"><span><span className="block font-medium">{holidayName(each)}</span><span className="text-text-muted">{weekday(each.date)} {shortDate(each.date)}</span></span><span className="text-text-muted">{until(each.date, today)}</span></li>)}</ul> : <Quiet>No holidays coming up.</Quiet>}
      </Panel>
    </div>
  </div>;
}
