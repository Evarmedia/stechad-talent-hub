// A payroll covers one month, written "2026-12". The server works in Lagos time, so the month turns there, not on this device.
const FIRST = "2026-01"; // the oldest tax rates
const move = (period: string, months: number) => { const [year, month] = period.split("-").map(Number); return new Date(Date.UTC(year, month - 1 + months)).toISOString().slice(0, 7); };
const thisMonth = (now: Date) => now.toLocaleDateString("sv-SE", { timeZone: "Africa/Lagos" }).slice(0, 7);
// A last day of pay (2026-11-30) before this month: that person is in no new payroll.
export const lastDayPassed = (lastDay: string | null | undefined, now = new Date()) => Boolean(lastDay && lastDay.slice(0, 7) < thisMonth(now));

export const monthName = (period: string) => new Date(`${period}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
// The months a payroll can be started for: next month back to the oldest rates, newest first.
export const payMonths = (now = new Date()) => {
  const months: string[] = [];
  for (let period = move(thisMonth(now), 1); period >= FIRST; period = move(period, -1)) months.push(period);
  return months;
};
// The month to offer: the one after the latest payroll, or this month when the last one was long ago. Empty when none is free.
export const offeredMonth = (taken: string[], now = new Date()) => {
  const free = payMonths(now).filter(period => !taken.includes(period)), current = thisMonth(now);
  const latest = [...taken].sort().at(-1), next = latest && move(latest, 1);
  const wanted = next && next >= move(current, -1) ? next : current;
  return free.includes(wanted) ? wanted : free[0] || "";
};
