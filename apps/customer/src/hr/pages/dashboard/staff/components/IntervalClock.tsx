import { useEffect, useState } from "react";
import { AlertTriangle, MapPin, MapPinOff } from "lucide-react";
import { Button } from "@stechad/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@stechad/ui/dialog";
import { cn } from "@stechad/ui/lib/utils";
import { clockTime, headline, useLocationMissing, useOrganizationName, type Clock, type ClockRule, type Entry } from "../myWork";
import { dayTime, digits, intervalName, lastOf, length, sessionsOf, time, useServerNow, worked } from "../sessions";
import { DayBar, Sessions } from "./dayParts";
import { Arrival, Busy, ClockOut } from "./myWorkParts";

const main = "bg-primary text-white hover:bg-primary/90";

export function LocationOff({ clock, doing }: { clock: Clock; doing: string }) {
  const organization = useOrganizationName();
  return <div className="space-y-3 rounded-lg border bg-white p-4 text-sm"><p className="font-medium">Turn on location to {doing}</p><p className="text-text-muted">{organization} records where people work while they are clocked in.</p>
    <Button variant="outline" className="w-full" disabled={clock.busy} onClick={() => void clock.shareLocation()}>{clock.busy && <Busy />}Turn on location</Button>
    {clock.shareProblem && <p role="alert" className="text-red-700">{clock.shareProblem}</p>}</div>;
}

// "Still working?", in the last minutes of an interval: beside the clock, and on the other pages.
export function StillWorking({ clock, ends, now, className }: { clock: Clock; ends: number; now: number; className?: string }) {
  const left = Math.max(1, Math.ceil((ends - now) / 6e4)), missing = useLocationMissing(clock);
  return <div className="space-y-3 rounded-lg border border-amber-600/40 bg-amber-50 p-4 text-sm"><p role="alert" className={cn("flex gap-2 font-medium text-amber-900", className)}><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /><span>Still working? You'll be clocked out at {time(new Date(ends).toISOString())}<span aria-hidden>, in {left} {left === 1 ? "minute" : "minutes"}</span>.</span></p>
    {missing ? <LocationOff clock={clock} doing="stay clocked in" /> : <Button className={`w-full ${main}`} disabled={clock.busy} onClick={() => void clock.stillWorking()}>{clock.busy && <Busy />}I'm still working</Button>}</div>;
}

// Today's clock under Interval check-in. `wide` puts the day's sessions beside it, for the dashboards.
export default function IntervalClock({ entry, rule, clock, refresh, workday, wide = false }: { entry: Entry | null; rule: ClockRule; clock: Clock; refresh: () => Promise<void>; workday?: { start: string; lateAfterMinutes: number }; wide?: boolean }) {
  const open = Boolean(entry?.isOpen), at = useServerNow(rule, open), ends = open && entry?.autoClockOutAt ? Date.parse(entry.autoClockOutAt) : null, now = ends ? Math.min(at, ends) : at;
  const [asking, setAsking] = useState(false), draft = useState<string | null>(null), organization = useOrganizationName(), missing = useLocationMissing(clock);
  // The server ends the session; the page is read again just after, so the clock stops on time.
  const wait = ends ? ends - at : 0;
  useEffect(() => { if (!ends) return; const timer = window.setTimeout(() => void refresh(), Math.max(1000, wait + 1000)); return () => window.clearTimeout(timer); }, [ends, rule.now]); // eslint-disable-line react-hooks/exhaustive-deps -- `wait` changes every second
  if (entry && ["Absent", "Cancelled"].includes(entry.status)) return <h2 className="text-lg font-semibold">{headline(entry)}</h2>;

  const sessions = entry ? sessionsOf(entry) : [], last = lastOf(sessions), over = rule.dayEnded, dayEnd = dayTime(rule.workEnd), warn = Boolean(ends) && entry?.endsWith === "interval" && ends! - now <= rule.warnMinutes * 6e4;
  const title = open && last ? `Clocked in since ${time(last.from)}` : over ? last ? "Done for today" : "The day has ended" : !last ? "You haven't clocked in yet" : `${last.by === "interval" ? "Clocked out" : "You clocked out"} at ${time(last.to || last.from)}`;
  return <div className={cn("grid gap-4", wide && last && "lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-x-10")}>
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold">{title}</h2><Arrival mark={entry?.punctuality} /></div>
      {entry && last && <div><p className={cn("text-4xl font-semibold tabular-nums", open && "text-primary")} aria-label="Total time today">{digits(worked(entry, now))}</p><p className="mt-1 text-sm text-text-muted">{open ? sessions.length > 1 ? `Total today, over ${sessions.length} sessions` : "Total today" : over ? "Total today. The counter starts again tomorrow." : "Paused. It continues when you clock back in."}</p></div>}
      {!last && <p className="text-sm text-text-muted">{over ? `Work ended at ${dayEnd}. You can clock in again tomorrow.` : `${workday ? `Work starts at ${clockTime(workday.start).replace(/^0/, "")}. After ${dayTime(workday.start, workday.lateAfterMinutes)} counts as late. ` : ""}You check in again every ${intervalName(rule.intervalMinutes)}, and the day ends at ${dayEnd}.`}</p>}
      {warn && <StillWorking clock={clock} ends={ends!} now={now} />}
      {ends && !warn && <p className="text-sm text-text-muted">{entry?.endsWith === "day" ? `The day ends at ${dayEnd}, in ${length((ends - now) / 1000)}.` : <>Next check-in by <span className="font-medium text-foreground">{time(new Date(ends).toISOString())}</span>, in {length((ends - now) / 1000)}.</>}</p>}
      {!open && !over && (missing ? <LocationOff clock={clock} doing="clock in" /> : <Button disabled={clock.busy} className={cn("w-full", main, wide && "sm:w-auto")} onClick={() => rule.agreed ? void clock.clockIn() : setAsking(true)}>{clock.busy && <Busy />}{last ? "Clock back in" : "Clock in"}</Button>)}
    </div>
    {last && <div className={cn("min-w-0 space-y-4", wide && "lg:row-span-2")}><DayBar sessions={sessions} now={now} />{(wide || sessions.length > 1) && <Sessions sessions={sessions} />}</div>}
    {open && <div className={cn("border-t pt-4", wide && "min-w-0")}><ClockOut clock={clock} saved={entry?.workLog} draft={draft} placeholder="Needed only when you clock out yourself" quiet /></div>}
    {!open && over && last && <p className="whitespace-pre-line text-sm text-text-muted">{entry?.workLog ? `Work summary: ${entry.workLog}` : "No work summary. Your hours still count."}</p>}
    <p className={cn("flex items-start gap-1.5 text-sm text-text-muted", wide && last && "lg:col-span-2")}>{missing ? <><MapPinOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />Location is off.</> : <><MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{open ? "Location is recorded every 10 minutes while this app is open." : "Location is recorded only while you are clocked in."}</>}</p>

    <Dialog open={asking} onOpenChange={setAsking}><DialogContent><DialogHeader><DialogTitle>Before you clock in</DialogTitle><DialogDescription>{organization} uses Interval check-in. This is how it works.</DialogDescription></DialogHeader>
      <dl className="space-y-4 text-sm">{[[`You check in every ${intervalName(rule.intervalMinutes)}`, "The app asks if you're still working. If you don't answer, you're clocked out. Your time is kept and continues when you clock back in."], ["Your location is recorded", "When you clock in and out, and every 10 minutes while the app is open. Nothing is recorded while you're clocked out or the app is closed."], ["You and your admins can see it", "Locations are deleted after 90 days. You can turn location off at any time, but then you can't clock in, and what was already recorded stays until then."]].map(([term, text]) => <div key={term}><dt className="font-medium">{term}</dt><dd className="mt-0.5 text-text-muted">{text}</dd></div>)}</dl>
      <DialogFooter className="gap-2 sm:gap-0"><Button variant="outline" onClick={() => setAsking(false)}>Not now</Button><Button className={main} onClick={() => { setAsking(false); void clock.clockIn(true); }}>Agree and clock in</Button></DialogFooter></DialogContent></Dialog>
  </div>;
}
