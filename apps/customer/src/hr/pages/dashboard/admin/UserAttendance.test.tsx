import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import UserAttendance from "./UserAttendance";

const state = vi.hoisted(() => ({ get: vi.fn(), patch: vi.fn(), toast: vi.fn() }));
vi.mock("../../../../hooks/useAuthContext", () => ({ useAuthContext: () => ({ user: { user_id: "boss", role: "admin" } }) }));
vi.mock("@stechad/ui/hooks/use-toast", () => ({ useToast: () => ({ toast: state.toast }) }));
vi.mock("@stechad/platform-client/apiService", () => ({ default: { get: state.get, patch: state.patch } }));
const entry = (id: string, work_date: string, punctuality: string | null) => ({ attendance_id: id, work_date, clock_in: `${work_date}T08:40:00Z`, clock_out: `${work_date}T16:00:00Z`, status: "completed", punctuality });
const show = (person: string) => render(<MemoryRouter initialEntries={[`/admin/users/${person}/attendance`]}><Routes><Route path="/admin/users/:id/attendance" element={<UserAttendance />} /></Routes></MemoryRouter>);
beforeEach(() => {
  vi.clearAllMocks(); state.patch.mockResolvedValue({});
  state.get.mockImplementation(async (path: string) => ({ data: { user: { user_id: path.split("/")[2].toLowerCase(), first_name: "Ada", email: "ada@example.test" }, entries: [entry("a", "2026-12-29", "late"), entry("b", "2026-12-27", null)], summary: { totalEntries: 2, workedHours: 14 }, pagination: { currentPage: 1, totalPages: 1, totalItems: 2 } } }));
});

it("filters by arrival and corrects one, except on days without a mark", async () => {
  show("ada");
  const mark = await screen.findByRole("combobox", { name: "Arrival on 29 Dec" });
  expect(screen.getAllByText(/9:40:00/)).toHaveLength(2); // Nigerian time wherever the admin is
  expect(mark).toHaveValue("late"); expect(screen.queryByRole("combobox", { name: "Arrival on 27 Dec" })).not.toBeInTheDocument();
  fireEvent.change(mark, { target: { value: "on_time" } });
  await waitFor(() => expect(state.patch).toHaveBeenCalledWith("admin/users/ada/attendance", "a", { punctuality: "on_time" }));
  await waitFor(() => expect(state.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Marked on time" })));
  fireEvent.change(screen.getByLabelText("Arrival"), { target: { value: "late" } });
  await waitFor(() => expect(state.get).toHaveBeenLastCalledWith("admin/users/ada/attendance", expect.objectContaining({ punctuality: "late", page: 1 })));
});
it("shows your own arrivals without a way to change them", async () => {
  show("BOSS"); // the address may be typed in capitals
  expect(await screen.findByRole("cell", { name: "Late" })).toBeInTheDocument(); expect(screen.queryByRole("combobox", { name: /Arrival on/ })).not.toBeInTheDocument();
});
