import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import UserAttendance from "./UserAttendance";

const state = vi.hoisted(() => ({ get: vi.fn(), patch: vi.fn(), toast: vi.fn(), map: vi.fn(), type: "standard" }));
vi.mock("../../../../hooks/useAuthContext", () => ({ useAuthContext: () => ({ user: { user_id: "boss", role: "admin" } }) }));
vi.mock("@stechad/ui/hooks/use-toast", () => ({ useToast: () => ({ toast: state.toast }) }));
vi.mock("@stechad/platform-client/apiService", () => ({ default: { get: state.get, patch: state.patch, api: { get: state.map } } }));
const entry = (date: string, extra = {}) => ({ id: date, date, clockIn: "09:40 AM", clockInAt: `${date}T08:40:00Z`, clockOut: "05:00 PM", clockOutAt: `${date}T16:00:00Z`, workLog: "Stock count", status: "Completed", punctuality: "late", isOpen: false, workedMinutes: 440, workedDuration: "7h 20m", workedSeconds: 26400, clockOutSource: "manual", sessions: null, ...extra });
const session = (from: string, to: string, by: string) => ({ from: `2026-12-29T${from}:00Z`, to: `2026-12-29T${to}:00Z`, by });
const days: Record<string, unknown[]> = {
  standard: [entry("2026-12-29"), entry("2026-12-27", { punctuality: null, clockOutSource: "automatic" })],
  interval: [entry("2026-12-29", { sessions: [session("08:40", "11:40", "interval"), session("12:00", "16:00", "day")], workedSeconds: 25200, workLog: "" }), entry("2026-12-28", { sessions: [{ from: "2026-12-28T08:00:00Z", to: "2026-12-28T16:00:00Z", by: "person" }], punctuality: "early" })],
};
const stats = { expected_days: 20, logged_days: 18, missed_days: 2, percent: 90, worked_seconds: 500400, average_seconds: 27800, days_worked: 18, early: 3, on_time: 13, late: 2, automatic_clock_outs: 4 };
const trail = { kept_days: 90, expired: false, places: [{ number: 1, latitude: 9.05785, longitude: 7.49508, accuracy: 12, address: "Central Area, Abuja" }], stops: [{ kind: "place", place: 1, from: "2026-12-29T08:40:00Z", to: "2026-12-29T09:40:00Z", points: 7, accuracy: 12 }, { kind: "gap", from: "2026-12-29T09:40:00Z", to: "2026-12-29T11:40:00Z" }, { kind: "unavailable", from: "2026-12-29T12:00:00Z", to: "2026-12-29T12:00:00Z", during: "clock_in" }] };
const show = (person: string) => render(<MemoryRouter initialEntries={[`/admin/users/${person}/attendance`]}><Routes><Route path="/admin/users/:id/attendance" element={<UserAttendance />} /></Routes></MemoryRouter>);
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-30T09:00:00Z") }); vi.clearAllMocks(); state.type = "standard"; state.patch.mockResolvedValue({}); state.map.mockResolvedValue(new Blob(["png"]));
  window.matchMedia = vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as unknown as typeof window.matchMedia;
  URL.createObjectURL = vi.fn(() => "blob:map"); URL.revokeObjectURL = vi.fn();
  state.get.mockImplementation(async (path: string, params: { month?: string } = {}) => ({ data: path.endsWith("/trail") ? trail : { user: { user_id: path.split("/")[2].toLowerCase(), first_name: "Ada", last_name: "Obi", email: "ada@example.test", job_title: "Engineer", employee_id: "STE0142" }, month: params.month, today: "2026-12-30", first: "2026-11-24", type: state.type, stats, entries: days[state.type] } }));
});
afterEach(() => { vi.useRealTimers(); });
const card = (name: string) => screen.getByRole("heading", { name }).parentElement;

it("shows the month in five figures, and moves between months back to the first record", async () => {
  show("ada"); expect(await screen.findByRole("heading", { name: "Ada Obi" })).toBeInTheDocument();
  expect(screen.getByText("Attendance record, Engineer, STE0142")).toBeInTheDocument();
  expect(card("Attendance")).toHaveTextContent("90%18 of 20 working days"); expect(card("Total time")).toHaveTextContent("139h 00m"); expect(card("Daily average")).toHaveTextContent("7h 43m");
  expect(card("Arrivals")).toHaveTextContent("13 on time3 early, 2 late"); expect(card("Missed days")).toHaveTextContent("2");
  expect(screen.getByRole("button", { name: "Next month" })).toBeDisabled(); fireEvent.click(screen.getByRole("button", { name: "Previous month" }));
  await waitFor(() => expect(state.get).toHaveBeenLastCalledWith("admin/users/ada/attendance", { month: "2026-11" })); await waitFor(() => expect(screen.getByRole("button", { name: "Previous month" })).toBeDisabled());
});
it("filters the days alone, and corrects an arrival, except on days without a mark", async () => {
  show("ada");
  const mark = await screen.findByRole("combobox", { name: "Arrival on 29 Dec" });
  expect(screen.getAllByText("9:40 AM")).toHaveLength(2); // Nigerian time wherever the admin is
  expect(mark).toHaveValue("late"); expect(screen.queryByRole("combobox", { name: "Arrival on 27 Dec" })).not.toBeInTheDocument();
  fireEvent.change(mark, { target: { value: "on_time" } });
  await waitFor(() => expect(state.patch).toHaveBeenCalledWith("admin/users/ada/attendance", "2026-12-29", { punctuality: "on_time" }));
  await waitFor(() => expect(state.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Marked on time" })));
  const asked = state.get.mock.calls.length; fireEvent.change(screen.getByLabelText("How the day ended"), { target: { value: "automatic" } });
  expect(screen.getByText(/^1 of 2 days/)).toBeInTheDocument(); expect(screen.queryByText("Tue 29 Dec")).not.toBeInTheDocument(); expect(card("Attendance")).toHaveTextContent("90%");
  fireEvent.change(screen.getByLabelText("Arrival"), { target: { value: "early" } }); expect(screen.getByText("No days match these filters.")).toBeInTheDocument(); expect(state.get).toHaveBeenCalledTimes(asked);
  fireEvent.change(screen.getByLabelText("Arrival"), { target: { value: "" } }); fireEvent.click(screen.getByRole("button", { name: "Open Sun 27 Dec" }));
  expect(screen.getByText("Automatic clock-out", { selector: "li span" })).toBeInTheDocument(); expect(screen.getByText("Stock count")).toBeInTheDocument(); expect(screen.queryByText("Where they were")).not.toBeInTheDocument();
});
it("opens an Interval check-in day to its sessions, places and one map", async () => {
  state.type = "interval"; show("ada"); expect(await screen.findByText(/Open a day to see its sessions and locations/)).toBeInTheDocument();
  expect(card("Automatic clock-outs")).toHaveTextContent("4"); expect(card("Attendance")).toHaveTextContent("18 of 20 working days, 2 missed"); expect(state.map).not.toHaveBeenCalled();
  expect(within(screen.getByRole("table")).getAllByRole("row")[1]).toHaveTextContent("Tue 29 Dec9:40 AM5:00 PM7h 00m2");
  fireEvent.click(screen.getByRole("button", { name: "Open Tue 29 Dec" }));
  expect(await screen.findByText("Central Area, Abuja")).toBeInTheDocument();
  for (const text of ["Interval ended", "Day ended"]) expect(screen.getByText(text, { selector: "li span" })).toBeInTheDocument();
  for (const text of ["No summary", "7 points, within 12 m", "Nothing recorded. The app was closed or had no location.", "Location unavailable at clock-in"]) expect(screen.getByText(text)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Open in map" })).toHaveAttribute("href", "https://www.google.com/maps/search/?api=1&query=9.05785,7.49508");
  expect(await screen.findByRole("img", { name: "Map of the day with 1 place, numbered as in the list" })).toHaveAttribute("src", "blob:map"); expect(state.map).toHaveBeenCalledOnce(); expect(state.map).toHaveBeenCalledWith("/admin/users/ada/attendance/2026-12-29/map", { responseType: "blob" });
  fireEvent.click(screen.getByRole("button", { name: "Close Tue 29 Dec" })); expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:map");
});
it("keeps the places when the map can't be loaded, and says when they were deleted", async () => {
  state.type = "interval"; state.map.mockRejectedValue(new Error("502")); show("ada");
  fireEvent.click(await screen.findByRole("button", { name: "Open Tue 29 Dec" }));
  expect(await screen.findByText("The map couldn't be loaded.")).toBeInTheDocument(); expect(screen.getByText("Central Area, Abuja")).toBeInTheDocument();
  state.get.mockResolvedValueOnce({ data: { places: [], stops: [], kept_days: 90, expired: true } }); fireEvent.click(screen.getByRole("button", { name: "Open Mon 28 Dec" }));
  expect(await screen.findByText("Locations are deleted after 90 days.")).toBeInTheDocument();
});
it("shows your own arrivals without a way to change them", async () => {
  show("BOSS"); // the address may be typed in capitals
  expect(await screen.findByRole("cell", { name: "Late" })).toBeInTheDocument(); expect(screen.queryByRole("combobox", { name: /Arrival on/ })).not.toBeInTheDocument();
});
it("doesn't count until now for someone removed while clocked in", async () => {
  const left = days.standard; days.standard = [entry("2026-12-22", { isOpen: true, clockOut: null, clockOutAt: null, status: "Present", workedSeconds: 0 })]; show("ada");
  fireEvent.click(await screen.findByRole("button", { name: "Open Tue 22 Dec" })); days.standard = left;
  expect(within(screen.getByRole("table")).getAllByRole("row")[1]).toHaveTextContent("Tue 22 Dec9:40 AM–0h 00m"); expect(screen.getByText("From 9:40 AM")).toBeInTheDocument(); expect(screen.getByText("No clock-out")).toBeInTheDocument();
});
