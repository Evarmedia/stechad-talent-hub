import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { PayrollContext, type PayrollStatus } from "../../../hooks/usePayroll";
import AdminDashboard from "./Index";
import { activity, ago, nextPayday, payParts, requestText, shortDate } from "./overview";

const state = vi.hoisted(() => ({ user: {} as Record<string, unknown>, answers: {} as Record<string, unknown>, get: vi.fn(), put: vi.fn(), post: vi.fn(), toast: vi.fn() }));
vi.mock("../../../../hooks/useAuthContext", () => ({ useAuthContext: () => ({ user: state.user, organizations: [{ organization_id: "o1", name: "Acme" }], activeOrganizationId: "o1" }) }));
vi.mock("@stechad/platform-client/apiService", () => ({ default: { get: state.get, put: state.put, post: state.post } }));
vi.mock("@stechad/ui/hooks/use-toast", () => ({ useToast: () => ({ toast: state.toast }) }));

const overview = {
  statistics: { totalUsers: 40, softDeletedUsers: 3, totalTalents: 12, totalProjectManagers: 4, totalJobs: 9, totalApplications: 31, newUsersThisMonth: 5, openJobs: 6, newJobsThisMonth: 2, newApplicationsThisMonth: 8 },
  people: { total: 21, inactive: 1, active: 20, present: 15, departments: [{ name: "Sales", total: 12, present: 9 }, { name: "Unassigned", total: 8, present: 6 }], newest: [{ id: "p1", name: "Ngozi Eze", employee_id: "EMP-9", job_title: null, department: "Sales", present: true, joined_at: "2026-12-20T09:00:00Z" }], working_days: [{ date: "2026-12-28", present: 1 }, { date: "2026-12-29", present: 14 }] },
  applications: { pending: 11, in_progress: 9, accepted: 7, rejected: 4 }, applicationsByWeek: [{ from: "2026-12-14", count: 3 }, { from: "2026-12-21", count: 1 }],
  recentActivity: { recentTalents: [], recentJobs: [], recentProjects: [] },
};
const leave = { id: "l1", type: "leave", owner: "Tunde Bakare", item: "Annual leave: 2027-01-11 – 2027-01-15", title: "Annual leave", start_date: "2027-01-11", end_date: "2027-01-15", status: "Pending", actions: ["approved", "rejected"], description: "Family trip" };
const claim = { id: "e1", type: "expense", owner: "Ada Obi", item: "Travel: NGN 48500.00", title: "Travel", amount: 48500, currency: "NGN", status: "Approved", actions: ["receipt_verified"], receipt_url: "https://example.test/receipt" };
const run = { id: "r1", period: "2026-12", status: "submitted", hold: null, totals: { people: 20, gross_minor: 1000000, net_minor: 800000, paye_minor: 100000, pension_employee_minor: 80000, pension_employer_minor: 100000, nhf_minor: 0, wallet_people: 20, wallet_net_minor: 800000 } };
const open = { enabled: true, included: true, can_prepare: true, can_approve: true, is_payee: false, wallet: null } as PayrollStatus;
const show = (payroll: PayrollStatus | null = null, error = "", loading = false) => render(<MemoryRouter><PayrollContext.Provider value={{ data: payroll, loading, error, reload: () => {} }}><AdminDashboard /></PayrollContext.Provider></MemoryRouter>);
const asked = () => state.get.mock.calls.map(([path]) => path);

beforeEach(() => {
  vi.clearAllMocks();
  state.user = { role: "admin", effective_permissions: ["*"] };
  state.answers = { "staff/attendance": { summary: { attendanceRate: 0, daysLogged: 0, expectedDays: 0, today: null } }, "admin/dashboard": overview, "staff/approvals": [leave, claim], "payroll/runs": { runs: [{ ...run, id: "r0", status: "cancelled" }, run], total: 2 }, "payroll/settings": { payday: 28 }, "admin/audit-logs": { logs: [{ audit_log_id: "a1", action: "user.updated", target_type: "User", occurred_at: "2026-12-01T00:00:00Z" }] }, "analytics/ask/pins": { pins: [] } };
  state.get.mockImplementation(async (path: string) => { if (state.answers[path] instanceof Error) throw state.answers[path]; return { data: state.answers[path] }; });
  state.put.mockResolvedValue({ success: true });
});

it("shows an admin the real figures, with applications where payroll is closed to them", async () => {
  show(); await screen.findByRole("heading", { name: "Overview" });
  expect(await screen.findByText("1 leave request, 1 expense")).toBeInTheDocument();
  expect(screen.getByText("75% of 20 active people")).toBeInTheDocument(); expect(screen.getByRole("img", { name: "Sales, clocked in: 9 of 12" })).toBeInTheDocument();
  expect(screen.getByText("of 31 received, 8 in 30 days")).toBeInTheDocument(); expect(screen.getByRole("heading", { name: "Applications" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "My attendance" })).toBeInTheDocument(); expect(screen.getByRole("link", { name: "Invite member" })).toHaveAttribute("href", "/admin/workforce?invite=1");
  expect(screen.queryByRole("heading", { name: "Recent activity" })).not.toBeInTheDocument();
  expect(asked()).not.toContain("payroll/runs"); expect(asked()).not.toContain("admin/audit-logs"); expect(asked()).not.toContain("admin/workforce");
});
it("shows a super admin the latest payroll that wasn't cancelled, and the audit log", async () => {
  state.user = { role: "super_admin", effective_permissions: ["*"], role_names: { project_manager: "Team Lead", talent: "Engineer" } } as typeof state.user; show(open);
  expect(await screen.findByText("Team Leads")).toBeInTheDocument(); expect(screen.getByText("All Engineers")).toBeInTheDocument();
  expect(await screen.findByRole("heading", { name: "Payroll summary" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Review payroll" })).toHaveAttribute("href", "/admin/payroll/runs/r1"); expect(screen.getByText("80%")).toBeInTheDocument();
  expect(await screen.findByText("User updated")).toBeInTheDocument(); expect(screen.queryByRole("link", { name: "My attendance" })).not.toBeInTheDocument();
});
it("lets an admin clock in here, and reads the figures again after it", async () => {
  show(); expect(await screen.findByText("You haven't clocked in yet")).toBeInTheDocument();
  state.post.mockImplementation(async () => { state.answers["staff/attendance"] = { summary: { attendanceRate: 0, daysLogged: 1, expectedDays: 1, today: { id: "t", date: "2026-12-30", clockIn: "08:40 AM", clockInAt: "2026-12-30T07:40:00Z", punctuality: "early", status: "Present", isOpen: true } } }; state.answers["admin/dashboard"] = { ...overview, people: { ...overview.people, present: 16 } }; });
  fireEvent.click(screen.getByRole("button", { name: "Clock in" }));
  expect(await screen.findByText("Clocked in since 08:40 AM")).toBeInTheDocument(); expect(await screen.findByText("80% of 20 active people")).toBeInTheDocument();
  expect(state.post).toHaveBeenCalledWith("staff/attendance/clock-in", {}); expect(screen.getByRole("button", { name: "Clock out" })).toBeDisabled();
});
it("keeps the figures when the clock can't be read, and gives a super admin none", async () => {
  state.answers["staff/attendance"] = new Error("Attendance is down"); const view = show();
  expect(await screen.findByRole("alert")).toHaveTextContent("Attendance is down"); expect(screen.getByText("75% of 20 active people")).toBeInTheDocument();
  view.unmount(); state.get.mockClear(); state.user = { role: "super_admin", effective_permissions: ["*"] }; show(); await screen.findByRole("heading", { name: "Overview" });
  expect(asked()).not.toContain("staff/attendance"); expect(screen.queryByRole("button", { name: "Clock in" })).not.toBeInTheDocument();
});
it("reads the charts out for people who can't see them", async () => {
  show(); await screen.findByRole("heading", { name: "Clocked in" });
  for (const text of ["Mon 28 Dec: 1 person", "Tue 29 Dec: 14 people", "Week of 14 Dec: 3 applications", "Week of 21 Dec: 1 application"]) expect(screen.getByText(text)).toBeInTheDocument();
});
it("filters the requests and decides one in place", async () => {
  show(); const list = within(await screen.findByRole("region", { name: "Needs your decision" })); await list.findByText("Annual leave, 11 Jan to 15 Jan");
  fireEvent.click(list.getByRole("button", { name: "Expense 1" }));
  expect(list.queryByText("Tunde Bakare")).not.toBeInTheDocument(); expect(list.getByText(/Travel, ₦48,500/)).toBeInTheDocument();
  expect(list.getByRole("link", { name: "View receipt" })).toHaveAttribute("href", "https://example.test/receipt"); expect(list.getByRole("button", { name: /^Verify receipt: Ada Obi/ })).toBeInTheDocument();
  fireEvent.click(list.getByRole("button", { name: "All 2" })); fireEvent.click(list.getByRole("button", { name: /^Approve: Tunde Bakare/ }));
  expect(state.put).not.toHaveBeenCalled(); state.answers["staff/approvals"] = [claim];
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Approve" }));
  await waitFor(() => expect(state.put).toHaveBeenCalledWith("staff/approvals/leave", "l1", { action: "approved", notes: "" }));
  await waitFor(() => expect(list.queryByText("Tunde Bakare")).not.toBeInTheDocument()); expect(list.getByRole("button", { name: "All 1" })).toBeInTheDocument();
});
it("leaves out what a custom role may not do", async () => {
  state.user = { role: "custom_ops", role_details: { permissions_managed: true }, effective_permissions: ["hr.admin", "hr.analytics"] }; show();
  await screen.findByRole("heading", { name: "Overview" });
  expect(asked()).not.toContain("staff/approvals"); expect(screen.queryByText("Needs your decision")).not.toBeInTheDocument(); expect(screen.queryByText("Waiting for approval")).not.toBeInTheDocument();
  for (const name of ["Invite member", "Import people", "Applications to review", "All Talents"]) expect(screen.queryByRole("link", { name })).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "All people" })).toBeInTheDocument();
});
it("keeps the page when approvals, payroll and the audit log fail, and lets each be tried again", async () => {
  state.user = { role: "super_admin", effective_permissions: ["*"] };
  for (const path of ["staff/approvals", "payroll/runs", "admin/audit-logs"]) state.answers[path] = new Error(`${path} is down`);
  show(open); await screen.findByRole("heading", { name: "Overview" });
  await waitFor(() => expect(screen.getAllByRole("alert")).toHaveLength(3)); expect(screen.getByText("75% of 20 active people")).toBeInTheDocument();
  state.answers["staff/approvals"] = []; fireEvent.click(within(screen.getByRole("region", { name: "Needs your decision" })).getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("Nothing is waiting for you.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Leave 0" })); state.answers["payroll/runs"] = { runs: [run], total: 1 };
  fireEvent.click(within(screen.getByRole("heading", { name: "Payroll summary" }).closest(".flex-col") as HTMLElement).getByRole("button", { name: "Try again" }));
  expect(screen.getByRole("heading", { name: "Overview" })).toBeInTheDocument(); expect(await screen.findByRole("link", { name: "Review payroll" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Leave 0" })).toHaveAttribute("aria-pressed", "true"); // the rest of the page stayed as it was
});
it.each<[string, PayrollStatus | null, string, boolean]>([
  ["is off", { ...open, enabled: false }, "", false], ["isn't in the plan", { ...open, included: false }, "", false],
  ["can't be read", null, "Payroll status is down", false], ["is still loading", null, "", true],
])("shows applications instead of payroll when payroll %s", async (_, status, error, loading) => {
  state.user = { role: "super_admin", effective_permissions: ["*"] }; show(status, error, loading);
  expect(await screen.findByRole("heading", { name: "Applications" })).toBeInTheDocument();
  for (const text of ["Payroll summary", "Payroll, take-home"]) expect(screen.queryByText(text)).not.toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument(); expect(asked()).not.toContain("payroll/runs"); expect(asked()).not.toContain("payroll/settings");
});
it("drops payroll when it was turned off after the app was opened", async () => {
  state.user = { role: "super_admin", effective_permissions: ["*"] }; state.answers["payroll/runs"] = Object.assign(new Error("Payroll is not available right now"), { code: "PAYROLL_OFF" }); show(open);
  expect(await screen.findByRole("heading", { name: "Applications" })).toBeInTheDocument(); await waitFor(() => expect(screen.queryByText("Payroll, take-home")).not.toBeInTheDocument()); expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
it("leaves recruitment out when the plan doesn't include it", async () => {
  state.answers["admin/dashboard"] = { ...overview, applications: null, applicationsByWeek: null, statistics: { ...overview.statistics, totalJobs: null, openJobs: null, newJobsThisMonth: null, totalApplications: null, newApplicationsThisMonth: null } }; show();
  expect(await screen.findByText("75% of 20 active people")).toBeInTheDocument(); expect(screen.getAllByText("Not in your plan")).toHaveLength(2);
  for (const name of ["Applications", "Applications received"]) expect(screen.queryByRole("heading", { name })).not.toBeInTheDocument(); expect(screen.queryByText("Applications to review")).not.toBeInTheDocument();
});
it("says when the figures themselves can't be loaded", async () => {
  state.answers["admin/dashboard"] = new Error("Server unavailable"); show();
  expect(await screen.findByRole("alert")).toHaveTextContent("Server unavailable");
});
it("reads well for an organization that has just started", async () => {
  state.answers["admin/dashboard"] = { ...overview, statistics: { ...overview.statistics, totalApplications: 0 }, people: { total: 0, inactive: 0, active: 0, present: 0, departments: [], newest: [], working_days: [{ date: "2026-12-29", present: 0 }] }, applicationsByWeek: [{ from: "2026-12-21", count: 0 }], applications: { pending: 0, in_progress: 0, accepted: 0, rejected: 0 } };
  state.answers["staff/approvals"] = []; show();
  expect(await screen.findByText("No active people yet.")).toBeInTheDocument(); for (const text of ["No applications yet.", "Nobody clocked in on these days.", "None in the last 8 weeks."]) expect(screen.getByText(text)).toBeInTheDocument(); expect(screen.getByText("0% of 0 active people")).toBeInTheDocument();
  expect(await screen.findByText("Nothing to decide")).toBeInTheDocument(); expect(screen.queryByText("Newest people")).not.toBeInTheDocument(); expect(screen.getByText("No Talents yet.")).toBeInTheDocument();
});
it("works out paydays, pay parts and request text", () => {
  expect([nextPayday(28, "2026-12-28"), nextPayday(28, "2026-12-29"), nextPayday(31, "2027-02-10"), nextPayday(30, "2027-02-28")]).toEqual(["2026-12-28", "2027-01-28", "2027-02-28", "2027-02-28"]);
  expect(payParts(run.totals).map((part) => [part.name, part.value])).toEqual([["Take-home pay", 800000], ["PAYE tax", 100000], ["Pension (staff share)", 80000], ["Other deductions", 20000]]);
  expect(requestText({ ...leave, end_date: leave.start_date } as never)).toBe("Annual leave, 11 Jan"); expect(shortDate("2027-01-11")).toBe("11 Jan");
  expect([activity("hrprofile.update", "HRProfile"), activity("leaverequest.create", "LeaveRequest"), activity("product.assignment.updated", "ProductAccess")]).toEqual(["HR profile update", "Leave request create", "Product assignment updated"]);
  expect([5, 90, 3000].map((minutes) => ago(new Date(0).toISOString(), minutes * 60000))).toEqual(["5m ago", "1h ago", "2d ago"]);
});
