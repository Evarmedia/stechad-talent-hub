import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import AttendancePage from "./Attendance";
import { holidayOn } from "./myWork";

const state = vi.hoisted(() => ({ user: {} as Record<string, unknown>, get: vi.fn(), post: vi.fn(), now: null as unknown }));
vi.mock("../../../../hooks/useAuthContext", () => ({ useAuthContext: () => ({ user: state.user }) }));
vi.mock("@stechad/ui/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@stechad/platform-client/apiService", () => ({ default: { get: state.get, post: state.post } }));

const today = "2026-12-30";
const day = (date: string, extra = {}) => ({ id: date, date, clockIn: "08:55 AM", clockInAt: `${date}T07:55:00Z`, clockOut: "05:00 PM", workLog: "Stock count", status: "Completed", punctuality: "on_time", isOpen: false, workedMinutes: 485, workedDuration: "8h 5m", clockOutSource: "manual", ...extra });
const months: Record<string, unknown[]> = {
  "2026-12": [day("2026-12-29", { punctuality: "late", clockIn: "09:40 AM" }), day("2026-12-28", { clockOut: null, workedDuration: null, status: "Absent", workLog: "", punctuality: "early" })],
  "2026-11": [day("2026-11-27", { clockOutSource: "automatic", workLog: "" })],
};
const reply = (month: string) => ({ data: {
  month, today, first: "2026-11-24", summary: { attendanceRate: 86, daysLogged: 19, expectedDays: 22, today: state.now }, entries: months[month] || [],
  holidays: [{ holiday_id: "h", name: "New Year", date: "2027-01-01", type: "Public holiday", region: null }],
  leave: [{ id: "l", type: "Annual leave", startDate: "2026-12-31", endDate: "2026-12-31", status: "Pending", feedback: "", createdAt: "" }], workday: { start: "08:30", lateAfterMinutes: 10 },
} });
const show = () => render(<MemoryRouter><AttendancePage /></MemoryRouter>);
const cell = (name: string | RegExp) => screen.getByRole("button", { name });
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-30T09:00:00Z") }); vi.clearAllMocks();
  state.user = { role: "staff" }; state.now = null; state.post.mockResolvedValue({}); state.get.mockImplementation(async (_: string, { month }: { month: string }) => reply(month));
});
afterEach(() => { vi.useRealTimers(); });

it("shows the month in days, how arrivals were marked, and the same month's records", async () => {
  show();
  expect(await screen.findByText(/19 of 22 working days so far, 1 late/)).toBeInTheDocument();
  expect(screen.getByText("Work starts at 08:30 AM. After 08:40 AM counts as late.")).toBeInTheDocument();
  expect(cell("Tuesday 29 Dec, 8h 5m, Late")).toBeInTheDocument(); expect(cell("Monday 28 Dec, Absent, Early")).toBeInTheDocument();
  expect(cell("Friday 25 Dec, Not logged")).toBeInTheDocument(); expect(cell("Thursday 31 Dec, Annual leave, waiting")).toBeInTheDocument(); expect(cell("Sunday 27 Dec")).toBeInTheDocument();
  const row = within(screen.getByRole("table")).getAllByRole("row")[1];
  expect(row).toHaveTextContent("Tue 29 Dec09:40 AM05:00 PM8h 5mStock countCompletedLate");
  fireEvent.click(cell("Monday 28 Dec, Absent, Early"));
  expect(within(screen.getByRole("region", { name: "Chosen day" })).getByText(/this day counts as absent/)).toBeInTheDocument();
  fireEvent.click(cell("Today")); expect(screen.queryByRole("region", { name: "Chosen day" })).not.toBeInTheDocument();
});
it("asks for one month at a time, back to the first record, and never shows a loading month as empty", async () => {
  show(); await screen.findByText(/19 of 22/);
  let arrive = () => {}; state.get.mockImplementationOnce((_: string, { month }: { month: string }) => new Promise((resolve) => { arrive = () => resolve(reply(month)); }));
  fireEvent.click(cell("Previous month"));
  expect(screen.getByRole("heading", { name: "November 2026" })).toBeInTheDocument(); expect(state.get).toHaveBeenLastCalledWith("staff/attendance", { month: "2026-11" });
  expect(cell("Friday 27 Nov")).toBeInTheDocument(); expect(screen.queryByText("Attendance history")).not.toBeInTheDocument();
  await act(async () => { arrive(); });
  expect(cell("Friday 27 Nov, 8h 5m, On time")).toBeInTheDocument(); expect(cell("Wednesday 25 Nov, Not logged")).toBeInTheDocument();
  expect(cell("Monday 23 Nov")).toBeInTheDocument(); // before the first record, so not "Not logged"
  expect(screen.getAllByText("Automatic").length).toBeGreaterThan(0); expect(cell("Previous month")).toBeDisabled();
});
it("says when a month can't be loaded, and keeps today's clock", async () => {
  show(); await screen.findByText(/19 of 22/);
  state.get.mockRejectedValueOnce(new Error("No connection")); fireEvent.click(cell("Previous month"));
  expect(await screen.findByRole("alert")).toHaveTextContent("No connection"); expect(cell("Clock in")).toBeInTheDocument();
  fireEvent.click(cell("Try again")); expect(await screen.findByText("Attendance history")).toBeInTheDocument();
});
it("knows a day off for everyone from an optional one, and a month without working days", async () => {
  const off = (type: string) => state.get.mockImplementation(async (_: string, { month }: { month: string }) => { const { data } = reply(month); return { data: { ...data, summary: { ...data.summary, daysLogged: 0, expectedDays: 0, attendanceRate: 0 }, holidays: [{ holiday_id: "t", name: "Today off", date: today, type, region: null, expected: true }] } }; });
  off("Public holiday"); const page = show(); expect(await screen.findByText("No working days yet this month")).toBeInTheDocument(); expect(screen.queryByText(/Work starts at/)).not.toBeInTheDocument();
  expect(screen.getAllByText("Today off (expected)").length).toBeGreaterThan(0);
  page.unmount(); off("Optional"); show(); expect(await screen.findByText(/Work starts at/)).toBeInTheDocument();
});
it("clocks an admin in, with their own way to change location sharing", async () => {
  state.user = { role: "admin" }; show();
  state.post.mockImplementation(async () => { state.now = day(today, { clockIn: "10:00 AM", clockOut: null, status: "Present", punctuality: "late", isOpen: true, workedDuration: null }); });
  fireEvent.click(await screen.findByRole("button", { name: "Clock in" }));
  expect(await screen.findByText("Clocked in since 10:00 AM")).toBeInTheDocument(); expect(state.post).toHaveBeenCalledWith("staff/attendance/clock-in", {});
  expect(screen.getByRole("link", { name: "Change location sharing" })).toHaveAttribute("href", "/admin/settings");
});
it("counts the holiday for everyone before a regional one on the same date", () => {
  const day = (name: string, type: string, region: string | null = null) => ({ holiday_id: name, name, date: "2027-03-10", type, region });
  const regional = day("Eko day", "Regional", "Lagos"), everyone = day("Eid-el-Fitr", "Public holiday");
  expect(holidayOn([regional, everyone], "2027-03-10")).toBe(everyone); expect(holidayOn([regional], "2027-03-10")).toBe(regional); expect(holidayOn([regional], "2027-03-11")).toBeUndefined();
});
it("uses the interval clock, and opens a day in the history to its sessions", async () => {
  const session = (from: string, to: string, by: string) => ({ from: `2026-12-29T${from}:00Z`, to: `2026-12-29T${to}:00Z`, by });
  state.user = { role: "staff", location_sharing_enabled: true };
  state.get.mockImplementation(async (path: string, { month }: { month?: string } = {}) => {
    if (path.endsWith("/trail")) return { data: { places: [], stops: [], kept_days: 90, expired: false } };
    const { data } = reply(month || "2026-12");
    return { data: { ...data, type: "interval", summary: { ...data.summary, clock: { type: "interval", intervalMinutes: 180, workEnd: "17:00", warnMinutes: 10, agreed: true, dayEnded: false, now: new Date().toISOString() } }, entries: [day("2026-12-29", { sessions: [session("08:00", "11:00", "interval"), session("11:30", "16:00", "day")], workedSeconds: 27000, clockOutAt: "2026-12-29T16:00:00Z" })] } };
  });
  show(); expect(await screen.findByText(/^Work starts at 8:30 AM. After 8:40 AM counts as late. You check in again every 3 hours/)).toBeInTheDocument();
  fireEvent.click(cell("Open Tue 29 Dec"));
  expect(screen.getByText("Interval ended")).toBeInTheDocument(); expect(await screen.findByText("No location was recorded.")).toBeInTheDocument(); expect(state.get).toHaveBeenCalledWith("staff/attendance/2026-12-29/trail", {});
});
