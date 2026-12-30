import { expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import AdminSettings from "./Settings";
const state = vi.hoisted(() => ({ user: { role: "admin", notification_sound_enabled: true, location_sharing_enabled: false, has_password: true }, get: vi.fn(), put: vi.fn(), remove: vi.fn(), plans: {} as Record<string, unknown> }));
vi.mock("../../../../hooks/useAuthContext", () => ({ useAuthContext: () => ({ user: state.user, updateUser: vi.fn() }) }));
vi.mock("@stechad/platform-client/apiService", () => ({ default: { get: state.get, putNoId: state.put, deleteCollection: state.remove } }));
const standard = { type: "standard", interval_minutes: 180, work_end: "17:00" };
const answer = (settings: Record<string, unknown>) => { state.plans = { today: "2026-12-30", current: standard, next: null }; state.get.mockImplementation(async (path: string) => ({ data: path === "admin/attendance-type" ? state.plans : settings })); };
it.each(["admin", "super_admin"])("combines account and system settings for %s", async (role) => {
  state.user.role = role; answer({ EMPLOYEE_ID_PREFIX: "STE" });
  render(<MemoryRouter initialEntries={["/admin/settings"]}><AdminSettings /></MemoryRouter>);
  expect(screen.getByRole("tab", { name: "Account" })).toHaveAttribute("data-state", "active");
  expect(screen.getByRole("switch", { name: "Notification sounds" })).toBeInTheDocument();
  expect(screen.queryByRole("switch", { name: "Automatic clock-out" })).not.toBeInTheDocument();
  fireEvent.mouseDown(screen.getByRole("tab", { name: "System" }), { button: 0, ctrlKey: false });
  expect(await screen.findByLabelText("Employee ID prefix")).toHaveValue("STE");
  expect(screen.queryByText("Update a user's Employee ID")).not.toBeInTheDocument();
  expect(screen.queryByRole("switch", { name: "Notification sounds" })).not.toBeInTheDocument();
});
it("explains the working day in times and saves only that", async () => {
  state.put.mockResolvedValue({}); answer({ EMPLOYEE_ID_PREFIX: "STE", WORK_START_TIME: "09:00", LATE_AFTER_MINUTES: 15 });
  render(<MemoryRouter initialEntries={["/admin/settings?tab=system"]}><AdminSettings /></MemoryRouter>);
  const save = await screen.findByRole("button", { name: "Save working day" }), minutes = screen.getByLabelText("Minutes allowed after that");
  expect(screen.getByText(/before 08:45 AM is early, up to 09:15 AM is on time/)).toBeInTheDocument(); expect(save).toBeDisabled();
  for (const value of ["", "121", "1.5"]) { fireEvent.change(minutes, { target: { value } }); expect(save).toBeDisabled(); }
  fireEvent.change(minutes, { target: { value: "0" } }); fireEvent.change(screen.getByLabelText("Work starts at"), { target: { value: "08:30" } });
  expect(screen.getByText(/before 08:15 AM is early, up to 08:30 AM is on time/)).toBeInTheDocument();
  fireEvent.click(save);
  await waitFor(() => expect(state.put).toHaveBeenCalledWith("admin/settings", { settings: { WORK_START_TIME: "08:30", LATE_AFTER_MINUTES: 0 } }));
  await waitFor(() => expect(save).toBeDisabled());
});
it("explains Interval check-in, starts it tomorrow after a confirmation, and can call it off", async () => {
  answer({ EMPLOYEE_ID_PREFIX: "STE", WORK_START_TIME: "09:00", LATE_AFTER_MINUTES: 15 }); state.remove.mockResolvedValue({});
  state.put.mockImplementation(async (_: string, body: Record<string, unknown>) => { state.plans = { ...state.plans, next: { ...body, from: "2026-12-31" } }; return {}; });
  render(<MemoryRouter initialEntries={["/admin/settings?tab=system"]}><AdminSettings /></MemoryRouter>);
  const save = () => screen.getByRole("button", { name: "Save attendance type" });
  fireEvent.click(await screen.findByRole("radio", { name: /Interval check-in/ }));
  expect(screen.getByText(/asked from 11:50 AM .* clocked out at 12:00 PM.*clocked out at 5:00 PM until the next day/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Work ends at"), { target: { value: "09:00" } }); expect(save()).toBeDisabled(); expect(screen.getByText("Work must end after it starts at 9:00 AM.")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Work ends at"), { target: { value: "17:30" } }); fireEvent.change(screen.getByLabelText("Check in every"), { target: { value: "150" } });
  fireEvent.click(save()); expect(state.put).not.toHaveBeenCalledWith("admin/attendance-type", expect.anything()); expect(await screen.findByText(/It starts tomorrow, 31 December/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Start tomorrow" }));
  await waitFor(() => expect(state.put).toHaveBeenCalledWith("admin/attendance-type", { type: "interval", interval_minutes: 150, work_end: "17:30" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Interval check-in starts tomorrow, 31 December. Standard applies until then."); expect(save()).toBeDisabled();
  state.plans = { ...state.plans, next: null }; fireEvent.click(screen.getByRole("button", { name: "Cancel the change" }));
  await waitFor(() => expect(state.remove).toHaveBeenCalledWith("admin/attendance-type")); await waitFor(() => expect(screen.getByRole("radio", { name: /Standard/ })).toBeChecked());
});
