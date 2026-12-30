import { expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import AdminSettings from "./Settings";
const state = vi.hoisted(() => ({ user: { role: "admin", notification_sound_enabled: true, location_sharing_enabled: false, has_password: true }, get: vi.fn(), put: vi.fn() }));
vi.mock("../../../../hooks/useAuthContext", () => ({ useAuthContext: () => ({ user: state.user, updateUser: vi.fn() }) }));
vi.mock("@stechad/platform-client/apiService", () => ({ default: { get: state.get, putNoId: state.put } }));
it.each(["admin", "super_admin"])("combines account and system settings for %s", async (role) => {
  state.user.role = role; state.get.mockResolvedValue({ data: { EMPLOYEE_ID_PREFIX: "STE" } });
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
  state.put.mockResolvedValue({}); state.get.mockResolvedValue({ data: { EMPLOYEE_ID_PREFIX: "STE", WORK_START_TIME: "09:00", LATE_AFTER_MINUTES: 15 } });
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
