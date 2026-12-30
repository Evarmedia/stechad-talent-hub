import { useEffect, useState } from "react";
import { lagosDay } from "../admin/overview";
import { clockTime, type ClockRule, type Entry, type Session } from "./myWork";

// The time of day in Nigeria, as people say it: "9:02 AM".
export const time = (at: string) => new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" });
export const dayTime = (at: string, plus = 0) => clockTime(at, plus).replace(/^0/, ""); // takes "17:00", gives "5:00 PM"
export const length = (seconds: number) => { const minutes = Math.floor(seconds / 60); return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`; };
export const digits = (seconds: number) => [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, Math.floor(seconds) % 60].map((part) => String(part).padStart(2, "0")).join(":");
export const intervalName = (minutes: number) => `${minutes / 60} ${minutes === 60 ? "hour" : "hours"}`;
export const lastOf = <T,>(list: T[]): T | undefined => list[list.length - 1];

export const endedBy: Record<string, string> = { person: "Clocked out", interval: "Interval ended", day: "Day ended", automatic: "Automatic clock-out" };
export type Stretch = Omit<Session, "by"> & { by: string | null };
// A day's sessions. A Standard day has one, from its clock-in to its clock-out.
const recorded = (entry: Entry): Stretch[] => entry.sessions || (!entry.clockInAt || ["Absent", "Cancelled"].includes(entry.status) ? [] : [{ from: entry.clockInAt, to: entry.clockOutAt || null, by: entry.clockOutAt ? entry.clockOutSource === "automatic" ? "automatic" : "person" : null }]);
// Someone removed while clocked in is never clocked out: an earlier day's open session has no end, and must not count until now.
export const sessionsOf = (entry: Entry) => recorded(entry).map((each) => each.to || entry.date === lagosDay() ? each : { ...each, by: "unknown" });
// Time worked, with the session that is running.
export const worked = (entry: Entry, now = Date.now()) => { const last = lastOf(sessionsOf(entry)); return (entry.workedSeconds || 0) + (entry.isOpen && last && !last.to && !last.by ? Math.max(0, (now - Date.parse(last.from)) / 1000) : 0); };

// The server's time, counted on by this device, so a clock that is set wrong here shows neither a wrong countdown nor a wrong total.
export function useServerNow(rule: Pick<ClockRule, "now"> | undefined, running: boolean) {
  const at = rule?.now, [clock, setClock] = useState({ at, skew: at ? Date.parse(at) - Date.now() : 0 }), [, tick] = useState(0);
  if (at !== clock.at) setClock({ at, skew: at ? Date.parse(at) - Date.now() : 0 });
  useEffect(() => { if (!running) return; const timer = window.setInterval(() => tick((value) => value + 1), 1000); return () => window.clearInterval(timer); }, [running]);
  return Date.now() + clock.skew;
}

// Reads again at a moment (the server ends a session by itself), and every half minute after it until there is news.
export function useReadAt(moment: number | null, now: number, answered: string | undefined, refresh: () => Promise<void>) {
  const wait = moment ? moment - now : 0;
  useEffect(() => {
    if (!moment) return;
    let again = 0; const read = () => void refresh(), first = window.setTimeout(() => { read(); again = window.setInterval(read, 30_000); }, wait > 0 ? wait : 30_000);
    return () => { window.clearTimeout(first); window.clearInterval(again); };
  }, [moment, answered, refresh]); // eslint-disable-line react-hooks/exhaustive-deps -- `wait` changes every second
}
