import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ClockReminder from "../../../../components/ClockReminder";
import { useClock, type ClockRule, type Entry } from "../myWork";
import IntervalClock from "./IntervalClock";

const state = vi.hoisted(() => ({ user: {} as Record<string, unknown>, update: vi.fn(), get: vi.fn(), post: vi.fn(), put: vi.fn(), toast: vi.fn(), refresh: vi.fn(), locate: vi.fn() }));
vi.mock("../../../../../hooks/useAuthContext", () => ({ useAuthContext: () => ({ user: state.user, updateUser: state.update, organizations: [{ organization_id: "o", name: "Kestrel Works" }], activeOrganizationId: "o" }) }));
vi.mock("@stechad/ui/hooks/use-toast", () => ({ useToast: () => ({ toast: state.toast }) }));
vi.mock("@stechad/platform-client/apiService", () => ({ default: { get: state.get, post: state.post, putNoId: state.put } }));

const at = (time: string) => `2026-12-30T${time}:00.000Z`; // Nigeria is an hour ahead
const entry = (extra: Partial<Entry> = {}) => ({ id: "e", date: "2026-12-30", clockIn: "09:02 AM", clockInAt: at("08:02"), clockOut: null, workLog: "", status: "Present", punctuality: "on_time", isOpen: true, workedMinutes: null, workedDuration: null, workedSeconds: 0, endsWith: "interval", autoClockOutAt: at("11:02"), sessions: [{ from: at("08:02"), to: null, by: null }], ...extra }) as Entry;
const paused = entry({ isOpen: false, endsWith: null, workedSeconds: 10800, sessions: [{ from: at("08:02"), to: at("11:02"), by: "interval" }] });
const rule = (extra: Partial<ClockRule> = {}): ClockRule => ({ type: "interval", intervalMinutes: 180, workEnd: "17:00", warnMinutes: 10, agreed: true, dayEnded: false, now: new Date().toISOString(), ...extra });
function Page({ now, how }: { now: Entry | null; how: ClockRule }) { const clock = useClock(state.refresh); return <IntervalClock entry={now} rule={how} clock={clock} refresh={state.refresh} />; }
const show = (now: Entry | null, how = rule()) => render(<MemoryRouter><Page now={now} how={how} /></MemoryRouter>);
const button = (name: string) => screen.getByRole("button", { name });
const click = (name: string) => act(async () => { fireEvent.click(button(name)); });
const clock = (time: string) => vi.setSystemTime(new Date(at(time)));
beforeEach(() => {
  vi.useFakeTimers({ now: new Date(at("10:00")) }); vi.clearAllMocks(); sessionStorage.clear(); state.user = { user_id: "u", role: "staff", location_sharing_enabled: true };
  state.get.mockResolvedValue({ data: { available: false } }); state.post.mockResolvedValue({}); state.refresh.mockResolvedValue(undefined); state.locate.mockImplementation((done: PositionCallback) => done({ coords: { latitude: 9.05, longitude: 7.49, accuracy: 12 } } as GeolocationPosition));
  Object.defineProperty(navigator, "geolocation", { configurable: true, value: { getCurrentPosition: state.locate } });
});
afterEach(() => { vi.useRealTimers(); });

it("asks people to agree once, then clocks in with their location", async () => {
  show(null, rule({ agreed: false })); expect(screen.getByText("You check in again every 3 hours, and the day ends at 5:00 PM.")).toBeInTheDocument();
  await click("Clock in"); expect(state.post).not.toHaveBeenCalled(); expect(screen.getByText("Kestrel Works uses Interval check-in. This is how it works.")).toBeInTheDocument();
  await click("Agree and clock in"); expect(state.post).toHaveBeenCalledWith("staff/attendance/clock-in", { agreed: true, latitude: 9.05, longitude: 7.49, accuracy: 12 });
});
it("counts the day over its sessions by the server's time, and asks in the last ten minutes", async () => {
  // This device is an hour behind the server.
  const running = entry({ workedSeconds: 3600, sessions: [{ from: at("08:02"), to: at("09:02"), by: "person" }, { from: at("09:30"), to: null, by: null }], autoClockOutAt: at("12:30") });
  show(running, rule({ now: at("11:00") }));
  expect(screen.getByLabelText("Total time today")).toHaveTextContent("02:30:00"); expect(screen.getByText("Total today, over 2 sessions")).toBeInTheDocument(); expect(screen.getByText("1:30 PM")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "I'm still working" })).not.toBeInTheDocument();
  act(() => { vi.advanceTimersByTime(82 * 60_000); }); // 1:22 PM in Nigeria, the interval ends at 1:30 PM
  expect(screen.getByRole("alert")).toHaveTextContent("Still working? You'll be clocked out at 1:30 PM, in 8 minutes.");
  await click("I'm still working"); expect(state.post).toHaveBeenCalledWith("staff/attendance/still-working", expect.objectContaining({ latitude: 9.05 }));
  state.refresh.mockClear(); await act(async () => { vi.advanceTimersByTime(8 * 60_000 + 2000); });
  expect(state.refresh).toHaveBeenCalled(); expect(screen.getByLabelText("Total time today")).toHaveTextContent("04:00:00"); // stops at the end of the interval
});
it("needs a summary only from people who clock out themselves, and keeps the one already written", async () => {
  show(entry({ workLog: "Stock count" })); expect(screen.getByLabelText("What did you complete today?")).toHaveValue("Stock count");
  await click("Clock out"); expect(state.post).toHaveBeenCalledWith("staff/attendance/clock-out", expect.objectContaining({ work_log: "Stock count" }));
});
it("pauses after an interval, and stops for the day at the finish time", async () => {
  const view = show(paused); expect(screen.getByRole("heading", { name: "Clocked out at 12:02 PM" })).toBeInTheDocument(); expect(screen.getByLabelText("Total time today")).toHaveTextContent("03:00:00");
  await click("Clock back in"); expect(state.post).toHaveBeenCalledWith("staff/attendance/clock-in", { latitude: 9.05, longitude: 7.49, accuracy: 12 });
  view.unmount(); show(paused, rule({ dayEnded: true })); expect(screen.queryByRole("button", { name: /Clock/ })).not.toBeInTheDocument(); expect(screen.getByPlaceholderText("Optional. Your hours count without it.")).toBeInTheDocument();
});
it("keeps a summary being written when the session ends by itself, and can still save it", async () => {
  const page = (now: Entry, how = rule()) => <MemoryRouter><Page now={now} how={how} /></MemoryRouter>, view = render(page(entry()));
  fireEvent.change(screen.getByLabelText("What did you complete today?"), { target: { value: "Stock count" } });
  view.rerender(page(paused)); expect(button("Clock back in")).toBeInTheDocument(); expect(screen.getByLabelText("What did you complete today?")).toHaveValue("Stock count");
  view.rerender(page(paused, rule({ dayEnded: true }))); await click("Save summary"); expect(state.post).toHaveBeenCalledWith("staff/attendance/clock-out", expect.objectContaining({ work_log: "Stock count" }));
  view.rerender(page({ ...paused, workLog: "Stock count" }, rule({ dayEnded: true }))); expect(button("Save summary")).toBeDisabled();
});
it("turns location on where it is needed, and explains a browser that blocks it", async () => {
  state.user.location_sharing_enabled = false; show(null); expect(screen.queryByRole("button", { name: "Clock in" })).not.toBeInTheDocument();
  state.locate.mockImplementationOnce((_: PositionCallback, refuse: PositionErrorCallback) => refuse({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError));
  await click("Turn on location"); expect(screen.getByRole("alert")).toHaveTextContent("Your browser is blocking location for this site."); expect(state.put).not.toHaveBeenCalled();
  state.put.mockResolvedValue({ data: { user: { role: "staff", location_sharing_enabled: true } } });
  state.locate.mockImplementationOnce((_: PositionCallback, fail: PositionErrorCallback) => fail({ code: 2, PERMISSION_DENIED: 1 } as GeolocationPositionError)); // allowed, but not found
  await click("Turn on location"); expect(state.put).toHaveBeenLastCalledWith("staff/location-sharing", { enabled: true, permission_status: "granted" }); await click("Turn on location");
  expect(state.put).toHaveBeenCalledWith("staff/location-sharing", { enabled: true, permission_status: "granted", latitude: 9.05, longitude: 7.49, accuracy: 12 }); expect(state.update).toHaveBeenCalledWith({ role: "staff", location_sharing_enabled: true });
});
it("says the browser refused, and shows how to turn location back on", async () => {
  state.locate.mockImplementationOnce((_: PositionCallback, refuse: PositionErrorCallback) => refuse({ code: 1 } as GeolocationPositionError)); state.post.mockRejectedValueOnce(Object.assign(new Error("Turn on location"), { code: "LOCATION_REQUIRED" }));
  show(paused); await click("Clock back in"); expect(state.post).toHaveBeenCalledWith("staff/attendance/clock-in", { location_denied: true });
  expect(button("Turn on location")).toBeInTheDocument();
});

const reminder = async (now: Entry | null, how: () => ClockRule, path = "/admin/users") => { state.get.mockImplementation(async () => ({ data: { summary: { today: now, clock: how() } } })); await act(async () => { render(<MemoryRouter initialEntries={[path]}><ClockReminder /></MemoryRouter>); }); };
it("asks on the other pages when the time comes, and can be hidden", async () => {
  await reminder(entry(), rule); expect(screen.queryByRole("alert")).not.toBeInTheDocument(); expect(state.get).toHaveBeenCalledTimes(1);
  await act(async () => { vi.advanceTimersByTime(52 * 60_000 + 1000); }); await act(async () => {});
  expect(screen.getByRole("alert")).toHaveTextContent("Still working? You'll be clocked out at 12:02 PM"); expect(state.get).toHaveBeenCalledTimes(2);
  await click("I'm still working"); expect(state.post).toHaveBeenCalledWith("staff/attendance/still-working", expect.anything());
  await click("Hide"); expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
it("asks again every half minute, not every second, while there is no answer after the interval", async () => {
  await reminder(entry(), rule); clock("11:01"); await act(async () => { vi.advanceTimersByTime(52 * 60_000); }); state.get.mockRejectedValue(new Error("No connection")); state.get.mockClear();
  await act(async () => { vi.advanceTimersByTime(3 * 60_000); }); expect(state.get.mock.calls.length).toBeGreaterThan(2); expect(state.get.mock.calls.length).toBeLessThan(9);
});
it("leaves the question to the clock on pages that have one", async () => {
  clock("10:55"); await reminder(entry(), rule, "/dashboard/staff"); expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
it("says so once when the interval ran out, wherever the app is opened again", async () => {
  clock("11:30"); await reminder(paused, rule, "/dashboard/staff"); expect(screen.getByRole("dialog")).toHaveTextContent("You were clocked out at 12:02 PM"); expect(screen.getByRole("dialog")).toHaveTextContent("Clock back in to continue from 3h 00m.");
  await click("Not now"); expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  await reminder(paused, rule); expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
it("stays quiet under Standard, after the day has ended, and for people who don't clock in", async () => {
  clock("11:30"); await reminder(paused, () => rule({ type: "standard" })); await reminder(paused, () => rule({ dayEnded: true })); expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  state.get.mockClear(); state.user = { role: "super_admin" }; await reminder(paused, rule); expect(state.get).not.toHaveBeenCalled();
});
