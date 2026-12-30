import { useEffect, useRef, useState } from "react";
import { useToast } from "@stechad/ui/hooks/use-toast";
import apiService from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { useAuthContext } from "../../../../hooks/useAuthContext";
import { claimStatus, formatAmount } from "../../../lib/expenseTotals";
import { announceClock, onWorkforceChange } from "../../../lib/workforceChanged";
import { clockLocation, requestBrowserLocationPermission } from "../../../../utils/locationPermission";
import { shortDate } from "../admin/overview";

export type Entry = { id: string; date: string; clockIn: string | null; clockInAt: string | null; clockOut: string | null; workLog: string; status: string; punctuality: string | null; isOpen: boolean; workedMinutes: number | null; workedDuration: string | null; clockOutSource?: string | null; clockOutAt?: string | null; autoClockOutAt?: string | null; workedSeconds?: number; sessions?: Session[] | null; endsWith?: "interval" | "day" | null };
// A day under Interval check-in is several of these. `by` says how one ended; the running one has no `to`.
export type Session = { from: string; to: string | null; by: "person" | "interval" | "day" | null };
// How today is recorded: once a day, or in intervals (`now` is the server's time when it answered).
export type ClockRule = { type: "standard" | "interval"; intervalMinutes: number; workEnd: string; warnMinutes: number; agreed: boolean; dayEnded: boolean; now: string };
export type Leave = { id: string; type: string; startDate: string; endDate: string; status: string; feedback: string; createdAt: string };
export type Expense = { id: string; category: string; amount: number; currency: string; date: string; status: string; feedback: string; receiptName: string | null; receiptUrl: string | null; createdAt: string };
export type Holiday = { holiday_id: string; name: string; date: string; type: string; region: string | null; expected?: boolean; public_holiday_id?: string | null };
export const holidayName = (each: Holiday) => each.expected ? `${each.name} (expected)` : each.name; // not confirmed by the government yet
// Who a holiday is for, when it is not everyone: "Optional", "Regional, Lagos". The rest are days off for the whole
// organization, the only ones the server leaves out of working days and arrival marks.
export const holidayScope = ({ type, region }: Holiday) => [["Optional", "Regional"].includes(type) || region ? type : "", region].filter(Boolean).join(", ");
// Two can share a date: the one that gives everyone the day off counts before an optional or regional one.
export const holidayOn = (holidays: Holiday[], date: string) => { const there = holidays.filter((each) => each.date === date); return there.find((each) => !holidayScope(each)) || there[0]; };
export type AttendanceSummary = { attendanceRate: number; daysLogged: number; expectedDays: number; today: Entry | null; clock?: ClockRule };

// Dates here are calendar days ("2026-12-30"), so they are worked out in UTC and never shift with the device.
export const range = (start: string, end: string) => start === end ? shortDate(start) : `${shortDate(start)} to ${shortDate(end)}`;
export const longDate = (date: string) => new Date(date).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const weekday = (date: string, form: "short" | "long" = "short") => new Date(date).toLocaleDateString("en-GB", { weekday: form, timeZone: "UTC" });
export const isWeekend = (date: string) => [0, 6].includes(new Date(date).getUTCDay());
export const addDays = (date: string, by: number) => new Date(Date.parse(date) + by * 864e5).toISOString().slice(0, 10);
export const until = (date: string, today: string) => { const days = Math.round((Date.parse(date) - Date.parse(today)) / 864e5); return days <= 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`; };
export const leaveOn = (leave: Leave[], date: string) => leave.find((each) => each.status !== "Rejected" && each.startDate <= date && each.endDate >= date);
export const arrivalName = (punctuality: string | null | undefined) => ({ early: "Early", on_time: "On time", late: "Late" })[punctuality || ""] || "";
// "09:00" and the minutes after it, as clock-in times are written: "09:15 AM".
export const clockTime = (start: string, plus = 0) => { const [hours, minutes] = start.split(":").map(Number); return new Date(Date.UTC(2000, 0, 1, hours, minutes + plus)).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" }); };

export const headline = (now: Entry | null) => !now ? "You haven't clocked in yet" : now.isOpen ? `Clocked in since ${now.clockIn}` : now.status === "Absent" ? "Marked absent today" : now.status === "Cancelled" ? "Tracking cancelled for today" : `Done for today, ${now.workedDuration}`;

export type Request = { id: string; kind: "Leave" | "Expense"; title: string; status: string; feedback: string; at: string };
export const requests = (leave: Leave[], expenses: Expense[]): Request[] => [
  ...leave.map((each) => ({ id: each.id, kind: "Leave" as const, title: `${each.type}, ${range(each.startDate, each.endDate)}`, status: each.status, feedback: each.feedback, at: each.createdAt })),
  ...expenses.map((each) => ({ id: each.id, kind: "Expense" as const, title: `${each.category}, ${formatAmount(each.amount, each.currency)}`, status: claimStatus(each), feedback: each.feedback, at: each.createdAt })),
].sort((a, b) => b.at.localeCompare(a.at));

export function useElapsed(since?: string | null) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!since) return; setNow(Date.now()); const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer); }, [since]);
  const seconds = since ? Math.max(0, Math.floor((now - Date.parse(since)) / 1000)) : 0;
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map((part) => String(part).padStart(2, "0")).join(":");
}

// Follows attendance that changes elsewhere: automatic clock-out, an approval, or the Assistant.
export function useFollow(refresh: () => Promise<void>) {
  useEffect(() => {
    const timer = window.setInterval(() => void refresh(), 60_000), stop = onWorkforceChange(() => void refresh());
    return () => { window.clearInterval(timer); stop(); };
  }, [refresh]);
}

export type Clock = { busy: boolean; refused: string; shareProblem: string; shareLocation: () => Promise<void>; clockIn: (agreed?: boolean) => Promise<boolean>; stillWorking: () => Promise<boolean>; clockOut: (workLog: string) => Promise<boolean>; saveSummary: (workLog: string) => Promise<boolean> };
// Clocks in and out with the browser's location, sent only while the person shares it. `refresh` reads the page again.
export function useClock(refresh: () => Promise<void>): Clock {
  const { toast } = useToast(), { user, updateUser } = useAuthContext();
  const shared = useRef(user?.location_sharing_enabled); shared.current = user?.location_sharing_enabled;
  const [busy, setBusy] = useState(false), [refused, setRefused] = useState(""), [shareProblem, setShareProblem] = useState(""); // `refused` is the server's code for the last refusal
  const send = async (path: string, body: Record<string, unknown>, done: string, failed: string) => {
    setBusy(true); setRefused("");
    try { await apiService.post(`staff/attendance/${path}`, { ...body, ...await clockLocation(() => Boolean(shared.current)) }); toast({ title: done }); announceClock(); await refresh(); return true; }
    catch (cause) { setRefused((cause as { code?: string } | null)?.code || ""); toast({ title: failed, description: getErrorMessage(cause), variant: "destructive" }); await refresh(); return false; }
    finally { setBusy(false); }
  };
  // Turns location on where it is needed to clock in, instead of sending people to their settings.
  const shareLocation = async () => {
    setBusy(true); setShareProblem("");
    try {
      const { status, location } = await requestBrowserLocationPermission();
      if (status !== "granted") return setShareProblem(status === "denied" ? "Your browser is blocking location for this site. Allow it in the browser's site settings, then try again." : status === "unavailable" ? "This browser can't share a location. Try another browser." : "Your location wasn't shared. Try again and choose Allow.");
      updateUser((await apiService.putNoId("staff/location-sharing", { enabled: true, permission_status: status, ...location })).data.user); setRefused("");
    } catch (cause) { setShareProblem(getErrorMessage(cause)); }
    finally { setBusy(false); }
  };
  return { busy, refused, shareProblem, shareLocation, clockIn: (agreed) => send("clock-in", agreed ? { agreed: true } : {}, "Clocked in", "Clock-in failed"), stillWorking: () => send("still-working", {}, "A new interval has started", "Could not start a new interval"), clockOut: (workLog) => send("clock-out", { work_log: workLog.trim() }, "Clocked out", "Clock-out failed"),
    saveSummary: (workLog) => send("clock-out", { work_log: workLog.trim() }, "Work summary saved", "Could not save the summary") }; // on a day that is already closed the server keeps only the text
}
export const useOrganizationName = () => { const { organizations, activeOrganizationId } = useAuthContext(); return organizations?.find((row) => row.organization_id === activeOrganizationId)?.name || "Your organization"; };
// Sharing is off, or the browser refused it at the last attempt.
export const useLocationMissing = (clock: Clock) => { const { user } = useAuthContext(); return !user?.location_sharing_enabled || clock.refused === "LOCATION_REQUIRED"; };
