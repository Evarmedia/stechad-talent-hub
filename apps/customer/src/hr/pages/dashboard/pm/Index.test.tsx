import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PMDashboard from "./Index";

const state = vi.hoisted(() => ({ user: {} as Record<string, unknown>, answers: {} as Record<string, unknown>, get: vi.fn(), post: vi.fn() }));
vi.mock("../../../../hooks/useAuthContext", () => ({ useAuthContext: () => ({ user: state.user }) }));
vi.mock("../../../hooks/usePayroll", () => ({ useHasPayslips: () => true }));
vi.mock("@stechad/platform-client/apiService", () => ({ default: { get: state.get, post: state.post } }));

const today = "2026-12-30"; // a Wednesday
const home = {
  user: { name: "Ada Obi", today },
  recruitment: {
    applications: { stages: { pending: 3, in_progress: 2, accepted: 1, rejected: 0 }, over_time: [{ from: "2026-12-21", count: 4 }, { from: "2026-12-28", count: 2 }], latest: [{ id: "a", name: "Tunde Bakare", job_title: "Electrician", status: "pending", at: "2026-12-29T10:00:00Z" }] },
    interviews: { count: 5, next: [{ id: "i", candidate: "Ngozi Eze", job_title: "Plumber", at: "2027-01-04T09:00:00Z", duration: 30, link: "meet.example.test/x" }, { id: "j", candidate: null, job_title: null, at: "2027-01-05T09:00:00Z", duration: null, link: null }] },
    jobs: { active: 7, list: [{ id: "j1", title: "Site lead", status: "closed", posted_at: "2026-12-01T09:00:00Z", applications: 1 }] },
  },
  projects: { active: 2, overdue: 1, completed: 4, list: [{ id: "p1", title: "Lekki fit-out", status: "in_progress", progress: 60, deadline: "2026-12-20", overdue: true }, { id: "p2", title: "Ikeja wiring", status: "planning", progress: 0, deadline: null, overdue: false }] },
  attendance: [{ id: "t", date: "2026-12-29", workedMinutes: 480, workedDuration: "8h 0m", isOpen: false, status: "Completed" }], attendanceSummary: { attendanceRate: 90, daysLogged: 18, expectedDays: 20, today: null },
  leave: [{ id: "l", type: "Annual leave", startDate: "2027-01-11", endDate: "2027-01-12", status: "Pending", feedback: "", createdAt: "2026-12-20T10:00:00Z" }], expenses: [], holidays: [],
};
const show = () => render(<MemoryRouter><PMDashboard /></MemoryRouter>);
const panel = (name: string) => within(screen.getByRole("heading", { name }).closest(".flex-col") as HTMLElement);
beforeEach(() => {
  vi.clearAllMocks(); state.user = { role: "project_manager", effective_permissions: ["submit_expenses"] }; state.post.mockResolvedValue({});
  state.answers = { "pm/dashboard": home, "staff/approvals": [], "payroll/me/payslips": [{ id: "s", period: "2026-11", paid_at: "2026-11-27T09:00:00Z" }] };
  state.get.mockImplementation(async (path: string) => { if (state.answers[path] instanceof Error) throw state.answers[path]; return { data: state.answers[path] }; });
});

it("shows a manager their hiring, projects and own week", async () => {
  show(); expect(await screen.findByRole("heading", { name: "Welcome, Ada" })).toBeInTheDocument(); await screen.findByText("Latest payslip");
  for (const [name, href] of [["Post job", "post-job"], ["Request leave", "leave"], ["Submit expense", "expenses"], ["Applications to review", "applications"], ["Upcoming interviews", "interviews"], ["Attendance this month", "attendance"], ["Manage jobs", "manage-jobs"], ["Payslips", "payslips"]]) expect(screen.getByRole("link", { name })).toHaveAttribute("href", `/dashboard/pm/${href}`);
  for (const text of ["of 6 applications received", "1 overdue", "18 of 20 working days", "Week of 21 Dec: 4 applications", "7 active", "2 active, 4 completed", "Overdue since 20 Dec", "Planning · No deadline", "Posted 1 Dec · 1 application", "November 2026"]) expect(screen.getByText(text)).toBeInTheDocument();
  expect(panel("Latest applicants").getByText("Waiting")).toBeInTheDocument();
  expect(panel("Upcoming interviews").getByRole("link", { name: /^Join the meeting: Ngozi Eze/ })).toHaveAttribute("href", "https://meet.example.test/x");
  expect(panel("Upcoming interviews").getByText("Unnamed applicant")).toBeInTheDocument(); expect(panel("Upcoming interviews").getByText("No link yet")).toBeInTheDocument();
  expect(screen.getByText(/^Annual leave/)).toBeInTheDocument(); expect(panel("This week").getByText("8h 0m")).toBeInTheDocument();
});
it("clocks in from the dashboard", async () => {
  show(); fireEvent.click(await screen.findByRole("button", { name: "Clock in" }));
  await waitFor(() => expect(state.post).toHaveBeenCalledWith("staff/attendance/clock-in", {})); await waitFor(() => expect(state.get.mock.calls.filter(([path]) => path === "pm/dashboard")).toHaveLength(2));
});
it("asks for decisions only from managers who can make them, and sends them to their own approvals", async () => {
  const view = show(); await screen.findByRole("heading", { name: "Welcome, Ada" });
  expect(screen.queryByText("Needs your decision")).not.toBeInTheDocument(); expect(state.get).not.toHaveBeenCalledWith("staff/approvals", expect.anything()); view.unmount();
  state.user = { ...state.user, effective_permissions: ["approve_leave"] }; // and no "submit_expenses"
  state.answers["staff/approvals"] = Array.from({ length: 8 }, (_, i) => ({ id: `${i}`, type: "leave", owner: `Person ${i}`, title: "Annual leave", start_date: today, end_date: today, status: "Pending", actions: ["approved"] }));
  show(); expect(await screen.findByRole("link", { name: "All requests" })).toHaveAttribute("href", "/workforce/manage?tab=approvals");
  expect(screen.queryByRole("link", { name: "Submit expense" })).not.toBeInTheDocument();
});
it("leaves hiring and projects out when the plan or the role does", async () => {
  state.answers["pm/dashboard"] = { ...home, recruitment: null, projects: null }; show();
  expect(await screen.findByText("18 of 20 working days")).toBeInTheDocument();
  for (const name of ["Post job", "Applications to review", "Upcoming interviews", "Active projects"]) expect(screen.queryByRole("link", { name })).not.toBeInTheDocument();
  for (const name of ["Applications by stage", "My jobs", "My projects"]) expect(screen.queryByRole("heading", { name })).not.toBeInTheDocument();
});
it("says when it can't be loaded", async () => {
  state.answers["pm/dashboard"] = new Error("Server unavailable"); show(); expect(await screen.findByRole("alert")).toHaveTextContent("Server unavailable");
});
