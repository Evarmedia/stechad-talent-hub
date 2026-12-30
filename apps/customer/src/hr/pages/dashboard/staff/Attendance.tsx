import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Badge } from "@stechad/ui/badge";
import { Button } from "@stechad/ui/button";
import { Card } from "@stechad/ui/card";
import { cn } from "@stechad/ui/lib/utils";
import ServerDataState from "../../../../components/ServerDataState";
import { useRemoteData } from "../../../../hooks/useRemoteData";
import { monthName } from "../../../lib/payMonths";
import { LoadError } from "../admin/components/overviewParts";
import { lagosDay, shortDate } from "../admin/overview";
import { DayBar, DayRecords, Sessions } from "./components/dayParts";
import IntervalClock from "./components/IntervalClock";
import { Arrival, ClockIn, ClockOut, Place, State } from "./components/myWorkParts";
import { sessionsOf } from "./sessions";
import { addDays, arrivalName, clockTime, headline, holidayName, holidayOn, holidayScope, isWeekend, leaveOn, longDate, range, until, useClock, useElapsed, useFollow, weekday, type AttendanceSummary, type Entry, type Holiday, type Leave } from "./myWork";

type Month = { type?: "standard" | "interval"; month: string; today: string; first: string | null; summary: AttendanceSummary; entries: Entry[]; holidays: Holiday[]; leave: Leave[]; workday: { start: string; lateAfterMinutes: number } };

// "My month": today's clock beside a calendar of work, leave and holidays, with the month's records below.
// Everyone who clocks in uses this page. The server is asked for one month at a time, back to the first record.
export default function AttendancePage() {
  const [chosen, setChosen] = useState<string | null>(null); // a day; until one is chosen the page follows today
  const month = (chosen || lagosDay()).slice(0, 7), page = useRemoteData<Month>("staff/attendance", { month }), { data, refresh } = page;
  useFollow(refresh);
  const clock = useClock(refresh), now = data?.summary.today || null, elapsed = useElapsed(now?.isOpen ? now.clockInAt : null);
  if (!data) return <ServerDataState title="Attendance" error={page.error} onRetry={page.reload} />;

  const { today, summary, workday } = data, day = chosen || today, isToday = day === today, thisMonth = today.slice(0, 7);
  // While another month loads, the days of the last one are still here: they are held back, not shown as empty.
  const ready = data.month === month, entries = ready ? data.entries : [], late = entries.filter((each) => each.punctuality === "late").length;
  const firstDay = `${month}-01`, offset = (new Date(firstDay).getUTCDay() + 6) % 7, size = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0)).getUTCDate(), started = data.first || today;
  const open = (date: string) => setChosen(date === today ? null : date);
  const move = (by: number) => { const next = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5) - 1 + by, 1)).toISOString().slice(0, 7); open(next === thisMonth ? today : `${next}-01`); };
  const on = (date: string) => ({ entry: entries.find((each) => each.date === date), holiday: holidayOn(data.holidays, date), leave: leaveOn(data.leave, date) });
  const { entry, holiday, leave } = on(day), dueToday = !isWeekend(today) && !data.holidays.some((each) => each.date === today && !holidayScope(each));
  const coming = [...data.holidays.filter((each) => each.date >= today).map((each) => ({ name: holidayName(each), start: each.date, end: each.date })), ...data.leave.filter((each) => each.endDate >= today).map((each) => ({ name: `${each.type}${each.status === "Pending" ? ", waiting" : ""}`, start: each.startDate, end: each.endDate }))].sort((a, b) => a.start.localeCompare(b.start)).slice(0, 4);

  const side = "bg-muted/40 p-5 md:p-6 xl:border-l";
  const comingUp = <><h2 className="text-sm font-semibold">Coming up</h2><ul className="mt-1.5 text-sm">{coming.map((each) => <li key={each.name + each.start}><button type="button" onClick={() => open(each.start)} className="-mx-2 flex w-[calc(100%+1rem)] justify-between gap-3 rounded-md border-0 bg-transparent px-2 py-1.5 text-left hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span><span className="block">{each.name}</span><span className="text-text-muted">{range(each.start, each.end)}</span></span><span className="shrink-0 text-text-muted">{until(each.start, today)}</span></button></li>)}</ul></>;

  return <div className="mx-auto max-w-[90rem] space-y-6 p-4 md:p-8">
    <div><h1 className="text-2xl font-bold tracking-tight text-primary">Attendance</h1><p className="mt-1 text-sm text-text-muted">{longDate(today)}</p></div>
    <Card className="overflow-hidden"><div className="grid xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0 p-4 md:p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div><h2 className="text-lg font-semibold" aria-live="polite">{monthName(month)}</h2>{month === thisMonth && !summary.expectedDays && <p className="mt-0.5 text-sm text-text-muted">No working days yet this month</p>}{month === thisMonth && summary.expectedDays > 0 && <p className="mt-0.5 text-sm text-text-muted"><span className="font-medium text-foreground">{summary.attendanceRate}%</span> attendance, {summary.daysLogged} of {summary.expectedDays} working days so far{late > 0 && `, ${late} late`}</p>}</div>
          <div className="flex gap-1">{!isToday && <Button size="sm" variant="ghost" className="h-10" onClick={() => open(today)}>Today</Button>}<Button size="icon" variant="ghost" aria-label="Previous month" disabled={month <= started.slice(0, 7)} onClick={() => move(-1)}><ChevronLeft className="h-4 w-4" /></Button><Button size="icon" variant="ghost" aria-label="Next month" onClick={() => move(1)}><ChevronRight className="h-4 w-4" /></Button></div>
        </div>
        {!ready && page.error && <div className="mb-4"><LoadError message={page.error} onRetry={page.reload} /></div>}
        <div className="grid grid-cols-7 gap-1 text-center text-xs text-text-muted sm:gap-1.5 sm:text-left" aria-hidden>{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((name) => <span key={name} className="pb-1 sm:pl-2">{name}</span>)}</div>
        <div className="grid grid-cols-7 gap-1 sm:gap-1.5" aria-busy={!ready}>{Array.from({ length: offset }, (_, i) => <span key={i} />)}{Array.from({ length: size }, (_, i) => addDays(firstDay, i)).map((date, i) => {
          const { entry, holiday, leave } = on(date), weekend = isWeekend(date), absent = entry?.status === "Absent", gap = !weekend && date < today && date >= started;
          const what = !ready ? "" : entry ? entry.isOpen ? "Clocked in" : entry.workedDuration || entry.status : holiday ? holiday.name : leave ? `${leave.type}${leave.status === "Pending" ? ", waiting" : ""}` : gap ? "Not logged" : "";
          const tone = entry ? absent ? "text-red-700" : "tabular-nums text-foreground" : holiday ? "text-amber-800" : leave ? "text-teal-800" : "text-text-muted", dot = entry ? absent ? "border border-red-700" : "bg-primary" : holiday ? "bg-amber-700" : leave ? "bg-teal-700" : "";
          const mark = arrivalName(entry?.punctuality);
          return <button key={date} type="button" aria-pressed={day === date} aria-label={[`${weekday(date, "long")} ${shortDate(date)}`, what, mark].filter(Boolean).join(", ")} onClick={() => open(date)} className={cn("flex h-14 min-w-0 flex-col items-center justify-between rounded-md border p-1.5 text-xs transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-20 sm:items-start sm:p-2", weekend && !what ? "border-transparent text-text-muted" : "bg-white", ready && holiday && "bg-amber-50", ready && leave && !holiday && "bg-teal-50", day === date && "border-primary ring-1 ring-primary")}>
            <span className="flex w-full items-start justify-center gap-1 sm:justify-between"><span className={cn("text-sm tabular-nums", date === today && "flex h-6 w-6 items-center justify-center rounded-full bg-primary font-semibold text-white")}>{i + 1}</span>{mark === "Late" && <span aria-hidden className="hidden font-medium text-amber-700 sm:block">Late</span>}</span>
            {ready && dot && <span aria-hidden className={cn("h-1.5 w-1.5 rounded-full sm:hidden", dot)} />}{what && <span aria-hidden className={cn("hidden w-full truncate text-left sm:block", tone)}>{what}</span>}
          </button>; })}</div>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-muted sm:hidden">{[["bg-primary", "Worked"], ["bg-teal-700", "Leave"], ["bg-amber-700", "Holiday"], ["border border-red-700", "Absent"]].map(([dot, name]) => <span key={name} className="flex items-center gap-1.5"><span aria-hidden className={cn("h-2 w-2 rounded-full", dot)} />{name}</span>)}</p>
      </div>

      {/* Without room beside the calendar, the clock stays on top and the chosen day opens under the calendar, where it was tapped. */}
      <section aria-label="Today" className={cn(side, "order-first border-b xl:order-none xl:border-b-0", !isToday && "xl:hidden")}>
        <p className="text-sm text-text-muted">Today</p>
        {summary.clock?.type === "interval" ? <div className="mt-1"><IntervalClock entry={now} rule={summary.clock} clock={clock} refresh={refresh} workday={dueToday ? workday : undefined} /></div> : <div className="mt-1 space-y-4">
          <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold">{headline(now)}</h2><Arrival mark={now?.punctuality} /></div>
          {!now ? <>{dueToday && <p className="text-sm text-text-muted">Work starts at {clockTime(workday.start)}. After {clockTime(workday.start, workday.lateAfterMinutes)} counts as late.</p>}<ClockIn clock={clock} className="w-full" /></> : now.isOpen ? <><p className="text-4xl font-semibold tabular-nums text-primary" aria-label="Time clocked in">{elapsed}</p><ClockOut clock={clock} /></> : <Worked entry={now} />}
          <Place />
        </div>}
        {coming.length > 0 && <div className="mt-5 hidden border-t pt-5 xl:block">{comingUp}</div>}
      </section>
      {!isToday && <section aria-label="Chosen day" aria-live="polite" className={cn(side, "border-t xl:border-t-0")}>
        <p className="text-sm text-text-muted">{weekday(day, "long")}, {shortDate(day)}</p>
        {ready ? <div className="mt-1 space-y-3">
          <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold">{entry ? entry.workedDuration || entry.status : (holiday && holidayName(holiday)) || leave?.type || (day > today ? "Nothing planned" : "Nothing logged")}</h2><Arrival mark={entry?.punctuality} /></div>
          {entry && <Worked entry={entry} />}
          {holiday && <p className="text-sm text-text-muted">{entry ? `${holiday.name}, ` : ""}{holiday.type}, {holiday.region || "all locations"}</p>}
          {leave && <div className="flex flex-wrap items-center gap-2 text-sm text-text-muted">{entry && `${leave.type}, `}{range(leave.startDate, leave.endDate)}<State>{leave.status}</State></div>}
        </div> : <p className="mt-1 text-sm text-text-muted">{page.error ? "Could not load this day." : "Loading…"}</p>}
      </section>}
      {isToday && coming.length > 0 && <div className={cn(side, "border-t xl:hidden")}>{comingUp}</div>}
    </div></Card>
    {ready && <History month={month} entries={entries} interval={data.type === "interval"} />}
  </div>;
}

// The same month as the calendar above, newest first: a table from xl, one block per day below that.
const History = ({ month, entries, interval }: { month: string; entries: Entry[]; interval: boolean }) => {
  const cell = "px-5 py-3.5 align-top", automatic = <Badge variant="outline" className="font-medium text-text-muted">Automatic</Badge>;
  const total = (each: Entry) => each.workedDuration || (each.isOpen ? "In progress" : "–");
  const log = (each: Entry) => each.workLog || (each.status === "Absent" ? "Clock-out missed" : each.isOpen ? "Written at clock-out" : "–");
  const marks = (each: Entry) => <div className="flex shrink-0 gap-1.5"><State>{each.status}</State><Arrival mark={each.punctuality} /></div>;
  return <Card className="min-w-0 overflow-hidden">
    <div className="border-b px-5 py-4 md:px-6"><h2 className="text-base font-semibold">Attendance history</h2><p className="mt-0.5 text-sm text-text-muted">{monthName(month)}{interval && entries.length > 0 && ". Open a day to see its sessions and locations."}</p></div>
    {!entries.length ? <p className="px-5 py-6 text-sm text-text-muted md:px-6">No attendance recorded in {monthName(month)}.</p> : interval ? <DayRecords entries={entries} interval path={(entry) => `staff/attendance/${entry.id}`} own /> : <>
      <table className="hidden w-full text-left text-sm xl:table"><thead><tr className="border-b text-text-muted">{["Date", "Clock in", "Clock out", "Total time", "Work summary", "Status"].map((name) => <th key={name} scope="col" className="whitespace-nowrap px-5 py-3 font-medium first:pl-6 last:pr-6">{name}</th>)}</tr></thead>
        <tbody className="divide-y">{entries.map((each) => <tr key={each.id}>
          <th scope="row" className={cn(cell, "whitespace-nowrap pl-6 font-medium")}>{weekday(each.date)} {shortDate(each.date)}</th>
          <td className={cn(cell, "whitespace-nowrap tabular-nums")}>{each.clockIn || "–"}</td>
          <td className={cn(cell, "whitespace-nowrap tabular-nums")}>{each.clockOut || "–"}{each.clockOutSource === "automatic" && <span className="mt-1 block">{automatic}</span>}</td>
          <td className={cn(cell, "whitespace-nowrap font-medium tabular-nums")}>{total(each)}</td>
          <td className={cn(cell, "w-full whitespace-pre-line text-text-muted")}>{log(each)}</td>
          <td className={cn(cell, "pr-6")}>{marks(each)}</td>
        </tr>)}</tbody></table>
      <ul className="divide-y text-sm xl:hidden">{entries.map((each) => <li key={each.id} className="space-y-1 px-5 py-3.5">
        <div className="flex items-center justify-between gap-3"><span className="font-medium">{weekday(each.date)} {shortDate(each.date)}</span>{marks(each)}</div>
        <div className="flex flex-wrap items-center gap-2 tabular-nums">{each.clockOut ? `${each.clockIn} to ${each.clockOut}, ${total(each)}` : `Clocked in at ${each.clockIn || "–"}`}{each.clockOutSource === "automatic" && automatic}</div>
        <p className="whitespace-pre-line text-text-muted">{log(each)}</p>
      </li>)}</ul></>}
  </Card>;
};

const Worked = ({ entry }: { entry: Entry }) => <div className="space-y-3 text-sm">
  {entry.sessions ? <><DayBar sessions={sessionsOf(entry)} now={Date.now()} /><Sessions sessions={sessionsOf(entry)} /></> : entry.clockIn && <div className="flex flex-wrap items-center gap-2 tabular-nums text-text-muted">{entry.clockOut ? `${entry.clockIn} to ${entry.clockOut}` : `Clocked in at ${entry.clockIn}`}{entry.clockOutSource === "automatic" && <Badge variant="outline" className="font-medium text-text-muted">Automatic clock-out</Badge>}</div>}
  {entry.status === "Absent" ? <p>There was no clock-out, so this day counts as absent.</p> : entry.workLog && <div><h3 className="font-medium">Work summary</h3><p className="mt-1 whitespace-pre-line">{entry.workLog}</p></div>}
</div>;
