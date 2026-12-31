import { Link } from "react-router-dom";
import { CalendarDays, ReceiptText, TrendingUp, Wallet } from "lucide-react";
import { Button } from "@stechad/ui/button";
import ServerDataState from "../../../../components/ServerDataState";
import { useAuthContext } from "../../../../hooks/useAuthContext";
import { useRemoteData } from "../../../../hooks/useRemoteData";
import CurrencyTotals from "../../../components/CurrencyTotals";
import type { CurrencyTotal } from "../../../lib/expenseTotals";
import { can } from "../../../lib/permissions";
import { Figure, Meter, More, Panel, Quiet } from "../admin/components/overviewParts";
import { count, shortDate } from "../admin/overview";
import { AttendanceFigure, ClockCard, OwnWorkPanels, type OwnWork } from "./components/OwnWork";
import { holidayName, longDate, until, useFollow, weekday } from "./myWork";

type Kpi = { id: string; title: string; currentPeriod: { label: string }; currentAppraisal: { overallScore: number } | null; latestScore: number | null };
type Home = OwnWork & {
  summary: { kpiScore: string; expenseTotals: CurrencyTotal[] };
  leaveBalance: { allowance: number; used: number; remaining: number };
  kpis: Kpi[]; user: { name: string; today: string };
};

export default function StaffDashboard() {
  const home = useRemoteData<Home>("staff/dashboard"), { refresh } = home;
  useFollow(refresh);
  if (!home.data) return <ServerDataState title="Dashboard" error={home.error} onRetry={home.reload} />;
  return <Dashboard home={home.data} refresh={refresh} />;
}

function Dashboard({ home, refresh }: { home: Home; refresh: () => Promise<void> }) {
  const { user: me } = useAuthContext(), { leaveBalance, summary } = home, { today } = home.user;
  const waiting = home.expenses.filter((each) => each.status === "Pending").length, coming = home.holidays.filter((each) => each.date >= today);
  return <div className="mx-auto max-w-[90rem] space-y-6 p-4 md:p-8">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><h1 className="text-2xl font-bold tracking-tight text-primary">Welcome, {home.user.name.split(" ")[0]}</h1><p className="mt-1 text-sm text-text-muted">{longDate(today)}</p></div>
      <div className="flex flex-wrap gap-2"><Button asChild variant="outline"><Link to="/dashboard/staff/leave"><CalendarDays aria-hidden />Request leave</Link></Button>{can(me, "submit_expenses") && <Button asChild variant="outline"><Link to="/dashboard/staff/expenses"><ReceiptText aria-hidden />Submit expense</Link></Button>}</div>
    </div>

    <ClockCard summary={home.attendanceSummary} refresh={refresh} />

    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      <AttendanceFigure month={home.attendanceSummary} />
      <Figure stacked icon={CalendarDays} label="Leave left" value={count(leaveBalance.remaining, "day")} to="/dashboard/staff/leave"><span className="mb-1.5 block">{leaveBalance.used} of {leaveBalance.allowance} used</span><Meter value={leaveBalance.used} total={leaveBalance.allowance} label="Leave used" className="h-1.5" /></Figure>
      <Figure stacked icon={Wallet} label="Expenses approved" value={<span className={summary.expenseTotals.length > 1 ? "text-lg sm:text-xl" : "max-sm:text-xl"}><CurrencyTotals totals={summary.expenseTotals} field="approved" empty="None yet" /></span>} to="/dashboard/staff/expenses">{waiting ? `${count(waiting, "recent claim")} waiting` : "No recent claims waiting"}</Figure>
      <Figure stacked icon={TrendingUp} label="KPI score" value={summary.kpiScore} to="/dashboard/staff/kpis">{home.kpis.length ? `${home.kpis.filter((kpi) => kpi.latestScore !== null).length} of ${count(home.kpis.length, "KPI")} scored` : "No KPIs assigned yet"}</Figure>
    </div>

    <OwnWorkPanels own={home} today={today} />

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
