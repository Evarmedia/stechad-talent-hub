import { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { X } from "lucide-react";
import { Button } from "@stechad/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@stechad/ui/dialog";
import { useAuthContext } from "../../hooks/useAuthContext";
import { useRemoteData } from "../../hooks/useRemoteData";
import { hasPersonalWorkforce } from "../lib/permissions";
import { announceWorkforceChange, onClockChange } from "../lib/workforceChanged";
import { LocationOff, StillWorking } from "../pages/dashboard/staff/components/IntervalClock";
import { useClock, useLocationMissing, type AttendanceSummary } from "../pages/dashboard/staff/myWork";
import { lastOf, length, time, useServerNow, worked } from "../pages/dashboard/staff/sessions";

const KEY = "stechad:clock-reminder"; // the clock-out or deadline this person closed the reminder for
const closed = () => { try { return sessionStorage.getItem(KEY) || ""; } catch { return ""; } };
const withClock = /^(\/attendance|\/dashboard\/(staff|pm)(\/attendance)?)\/?$/; // these pages ask beside the clock itself

// Interval check-in away from the clock: asks "Still working?" on any HR page, and says so when the interval ran out,
// also when the app is opened again after that. The browser can't do this while the app is closed.
export default function ClockReminder() {
  const { user } = useAuthContext(), { pathname } = useLocation();
  const { data, refresh } = useRemoteData<{ summary: AttendanceSummary }>(hasPersonalWorkforce(user) && user?.role !== "talent" ? "staff/attendance" : null);
  const clock = useClock(useCallback(async () => { announceWorkforceChange(); }, [])), missing = useLocationMissing(clock), [hidden, setHidden] = useState(closed);
  const rule = data?.summary.clock, entry = data?.summary.today, interval = rule?.type === "interval";
  const ends = interval && entry?.isOpen && entry.endsWith === "interval" && entry.autoClockOutAt ? Date.parse(entry.autoClockOutAt) : null, warning = ends ? ends - rule!.warnMinutes * 6e4 : null;
  useEffect(() => {
    const back = () => { if (document.visibilityState === "visible") void refresh(); }, stop = onClockChange(() => void refresh());
    document.addEventListener("visibilitychange", back);
    return () => { stop(); document.removeEventListener("visibilitychange", back); };
  }, [refresh]);
  const now = useServerNow(rule, Boolean(ends)), warn = Boolean(warning) && now >= warning! && now < ends!;
  // Read again when the question is due, in case it was answered on another device, and when the interval has run out.
  const next = ends ? warn || now >= ends ? ends + 1500 : warning : null;
  useEffect(() => { if (!next) return; const timer = window.setTimeout(() => void refresh(), Math.max(1000, next - now)); return () => window.clearTimeout(timer); }, [next, rule?.now]); // eslint-disable-line react-hooks/exhaustive-deps -- `now` changes every second

  const hide = (key: string) => { try { sessionStorage.setItem(KEY, key); } catch { /* private window: hidden until the page is loaded again */ } setHidden(key); };
  if (!interval || !entry) return null;
  const last = lastOf(entry.sessions || []), out = !entry.isOpen && entry.status !== "Cancelled" && !rule.dayEnded && last?.by === "interval" && last.to && hidden !== last.to ? last.to : null, deadline = String(ends);
  return <>
    {warn && !withClock.test(pathname) && hidden !== deadline && <aside aria-label="Interval check-in" className="fixed inset-x-4 bottom-4 z-40 rounded-lg shadow-lg sm:left-auto sm:w-96">
      <StillWorking clock={clock} ends={ends!} now={now} className="pr-12" /><Button size="icon" variant="ghost" aria-label="Hide" className="absolute right-1 top-1 h-9 w-9 text-amber-900 hover:bg-amber-100" onClick={() => hide(deadline)}><X className="h-4 w-4" aria-hidden /></Button></aside>}
    <Dialog open={Boolean(out)} onOpenChange={(open) => { if (!open && out) hide(out); }}>{out && <DialogContent><DialogHeader><DialogTitle>You were clocked out at {time(out)}</DialogTitle><DialogDescription>Your {rule.intervalMinutes / 60}-hour interval ended. Clock back in to continue from {length(worked(entry))}. Time since then isn't counted.</DialogDescription></DialogHeader>
      {missing && <LocationOff clock={clock} doing="clock back in" />}
      <DialogFooter className="gap-2 sm:gap-0"><Button variant="outline" onClick={() => hide(out)}>Not now</Button>{!missing && <Button className="bg-primary text-white hover:bg-primary/90" disabled={clock.busy} onClick={() => void clock.clockIn()}>Clock back in</Button>}</DialogFooter></DialogContent>}</Dialog>
  </>;
}
