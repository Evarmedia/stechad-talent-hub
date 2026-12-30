import { useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { CalendarCheck, CalendarX, ChevronLeft, ChevronRight, Clock3, Hourglass, LogIn, TimerReset, type LucideIcon } from "lucide-react";
import { useToast } from "@stechad/ui/hooks/use-toast";
import apiService from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { Button } from "@stechad/ui/button";
import { Card } from "@stechad/ui/card";
import { cn } from "@stechad/ui/lib/utils";
import { useAuthContext } from "../../../../hooks/useAuthContext";
import { useRemoteData } from "../../../../hooks/useRemoteData";
import ServerDataState from "../../../../components/ServerDataState";
import { monthName } from "../../../lib/payMonths";
import { DayRecords } from "../staff/components/dayParts";
import { arrivalName, type Entry } from "../staff/myWork";
import { endedBy, length, sessionsOf } from "../staff/sessions";
import { Initials, Meter } from "./components/overviewParts";
import { count, lagosDay, shortDate } from "./overview";

type Stats = { expected_days: number; logged_days: number; missed_days: number; percent: number | null; worked_seconds: number; average_seconds: number | null; early: number; on_time: number; late: number; automatic_clock_outs: number };
type RecordData = { user: { user_id: string; first_name?: string; last_name?: string; email: string; job_title?: string | null; employee_id?: string | null; deleted_at?: string | null }; month: string; today: string; first: string | null; type: "standard" | "interval"; stats: Stats; entries: Entry[] };
const marks = ["early", "on_time", "late"], statuses = ["Present", "Completed", "Absent", "Cancelled"];

const Stat = ({ icon: Icon, label, value, className, children }: { icon: LucideIcon; label: string; value: ReactNode; className?: string; children: ReactNode }) => <Card className={cn("min-w-0 p-4 md:col-span-2 md:p-5 xl:col-span-1", className)}>
  <h2 className="flex items-center justify-between gap-2 text-sm font-normal text-text-muted">{label}<Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden /></h2>
  <p className="mt-1 text-[1.625rem] font-semibold leading-8 tracking-tight tabular-nums">{value}</p><div className="mt-2 text-xs text-text-muted">{children}</div></Card>;

// One person's attendance for a month: five figures, then its days. The filters change only the days.
export default function UserAttendance() {
  const { toast } = useToast(), { user } = useAuthContext(), { id } = useParams(), [saving, setSaving] = useState("");
  const [month, setMonth] = useState(lagosDay().slice(0, 7)), [filters, setFilters] = useState({ status: "", arrival: "", ended: "" });
  const remote = useRemoteData<RecordData>(`admin/users/${id}/attendance`, { month }), { data } = remote, person = data?.user;
  const name = [person?.first_name, person?.last_name].filter(Boolean).join(" ") || person?.email || "", thisMonth = lagosDay().slice(0, 7);
  const move = (by: number) => setMonth(new Date(Date.UTC(+month.slice(0, 4), +month.slice(5) - 1 + by, 1)).toISOString().slice(0, 7));
  // The clock-in time stays as it was recorded; only the mark is corrected, and the audit log keeps both.
  const correct = async (entry: string, punctuality: string) => {
    setSaving(entry);
    try { await apiService.patch(`admin/users/${id}/attendance`, entry, { punctuality }); toast({ title: `Marked ${arrivalName(punctuality).toLowerCase()}`, description: "The change is in the audit log." }); await remote.refresh(); }
    catch (cause) { toast({ title: "Could not change the arrival", description: getErrorMessage(cause), variant: "destructive" }); }
    finally { setSaving(""); }
  };
  const arrival = (entry: Entry) => !entry.punctuality ? null : person?.user_id === user?.user_id ? arrivalName(entry.punctuality)
    : <select aria-label={`Arrival on ${shortDate(entry.date)}`} className="h-9 rounded-md border border-input bg-white px-2 text-sm" disabled={saving === entry.id} value={entry.punctuality} onChange={(event) => void correct(entry.id, event.target.value)}>{marks.map((mark) => <option key={mark} value={mark}>{arrivalName(mark)}</option>)}</select>;
  // While another month loads, the last one is still here: it is held back, not shown under the wrong name.
  const ready = data?.month === month ? data : null;
  return <div className="mx-auto max-w-[90rem] space-y-6 p-4 md:p-8">
    <Link to="/admin/users" className="text-sm font-medium text-primary underline-offset-4 hover:underline">Back to users</Link>
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-4"><Initials name={name} className="h-12 w-12 text-sm" /><div className="min-w-0"><h1 className="break-words text-2xl font-bold tracking-tight text-primary">{name || "Attendance record"}</h1><p className="text-sm text-text-muted">{["Attendance record", person?.job_title, person?.employee_id, person?.deleted_at && "Deleted account"].filter(Boolean).join(", ")}</p></div></div>
      <div className="flex items-center gap-1"><Button size="icon" variant="outline" aria-label="Previous month" disabled={!data || month <= (data.first || data.today).slice(0, 7)} onClick={() => move(-1)}><ChevronLeft className="h-4 w-4" aria-hidden /></Button><p className="min-w-40 text-center font-semibold" aria-live="polite">{monthName(month)}</p><Button size="icon" variant="outline" aria-label="Next month" disabled={month >= thisMonth} onClick={() => move(1)}><ChevronRight className="h-4 w-4" aria-hidden /></Button></div>
    </div>
    {ready ? <Month data={ready} filters={filters} setFilters={setFilters} arrival={arrival} /> : <ServerDataState title="Attendance record" error={remote.error} onRetry={remote.reload} />}
  </div>;
}

type Filters = { status: string; arrival: string; ended: string };
function Month({ data, filters, setFilters, arrival }: { data: RecordData; filters: Filters; setFilters: (filters: Filters) => void; arrival: (entry: Entry) => ReactNode }) {
  const { stats, entries, user } = data, interval = data.type === "interval", name = monthName(data.month);
  const shown = entries.filter((each) => (!filters.status || each.status === filters.status) && (!filters.arrival || each.punctuality === filters.arrival) && (!filters.ended || sessionsOf(each).some((session) => session.by === filters.ended)));
  const parts = ([["on_time", stats.on_time, "bg-primary"], ["early", stats.early, "bg-slate-600"], ["late", stats.late, "bg-amber-600"]] as const).filter(([, value]) => value);
  // A month in which the type changed has days of both kinds.
  const endings = Object.entries(endedBy).filter(([key]) => key === "person" || (key === "automatic" ? !interval : interval) || entries.some((each) => sessionsOf(each).some((session) => session.by === key)));
  const choice = (key: keyof Filters, label: string, all: string, options: [string, string][]) => <select aria-label={label} className="h-10 w-full rounded-md border border-input bg-white px-3 text-sm sm:w-auto" value={filters[key]} onChange={(event) => setFilters({ ...filters, [key]: event.target.value })}><option value="">{all}</option>{options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select>;
  return <>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-6 md:gap-4 xl:grid-cols-5">
      <Stat icon={CalendarCheck} label="Attendance" value={stats.percent === null ? "–" : `${stats.percent}%`}>{stats.expected_days ? <><Meter value={stats.logged_days} total={stats.expected_days} label="Days worked" className="mb-2" />{stats.logged_days} of {count(stats.expected_days, "working day")}{interval && `, ${stats.missed_days} missed`}</> : "No working days yet"}</Stat>
      <Stat icon={Clock3} label="Total time" value={length(stats.worked_seconds)}>Clocked in during {name.split(" ")[0]}</Stat>
      <Stat icon={Hourglass} label="Daily average" value={stats.average_seconds === null ? "–" : length(stats.average_seconds)}>For each day worked</Stat>
      <Stat icon={LogIn} label="Arrivals" value={parts.length ? `${stats.on_time} on time` : "–"} className="md:col-span-3 xl:col-span-1">{parts.length ? <><div aria-hidden className="mb-2 flex h-2 gap-0.5 overflow-hidden rounded-full">{parts.map(([key, value, tone]) => <span key={key} className={tone} style={{ flex: value }} />)}</div>{stats.early} early, {stats.late} late</> : "No arrivals marked"}</Stat>
      {interval ? <Stat icon={TimerReset} label="Automatic clock-outs" value={stats.automatic_clock_outs} className="col-span-2 md:col-span-3 xl:col-span-1">Times an interval ended without an answer</Stat> : <Stat icon={CalendarX} label="Missed days" value={stats.missed_days} className="col-span-2 md:col-span-3 xl:col-span-1">Working days with no clock-in</Stat>}
    </div>
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b px-5 py-4 md:px-6"><div><h2 className="text-base font-semibold">Attendance records</h2><p className="mt-0.5 text-sm text-text-muted">{shown.length === entries.length ? count(entries.length, "day") : `${shown.length} of ${count(entries.length, "day")}`}{entries.length > 0 && `. Open a day to see its ${interval ? "sessions and locations" : "times and summary"}.`}</p></div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">{choice("status", "Status", "All statuses", statuses.map((status) => [status, status]))}{choice("arrival", "Arrival", "All arrivals", marks.map((mark) => [mark, arrivalName(mark)]))}{choice("ended", interval ? "How a session ended" : "How the day ended", "Any ending", endings)}</div></div>
      {shown.length ? <DayRecords entries={shown} interval={interval} path={(entry) => `admin/users/${user.user_id}/attendance/${entry.id}`} arrival={arrival} /> : <p className="px-5 py-6 text-sm text-text-muted md:px-6">{entries.length ? "No days match these filters." : `No attendance recorded in ${name}.`}</p>}
    </Card>
  </>;
}
