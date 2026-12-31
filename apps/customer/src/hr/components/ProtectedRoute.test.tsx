import { it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import ProtectedRoute from "./ProtectedRoute";
import { payrollPermissions } from "../lib/permissions";
const state = vi.hoisted(() => ({ user: { role: "staff", effective_permissions: [] as string[], talent: undefined as undefined | { is_onboarded: boolean } } }));
vi.mock("../../hooks/useAuthContext", () => ({ useAuthContext: () => ({ user: state.user, loading: false }) }));
it("denies direct feature routes without grants", () => {
  state.user = { role: "staff", effective_permissions: [], talent: undefined };
  render(<MemoryRouter><ProtectedRoute requiredPermission="create_projects"><button>Create project</button></ProtectedRoute></MemoryRouter>);
  expect(screen.getByRole("alert")).toHaveTextContent("Access denied"); expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
it("opens a granted feature for a regular user", () => {
  state.user = { role: "staff", effective_permissions: ["create_project"], talent: undefined };
  render(<MemoryRouter><ProtectedRoute requiredPermission="create_projects"><button>Create project</button></ProtectedRoute></MemoryRouter>);
  expect(screen.getByRole("button", { name: "Create project" })).toBeInTheDocument();
});
it("allows personal settings before talent onboarding", () => {
  state.user = { role: "talent", effective_permissions: [], talent: { is_onboarded: false } };
  render(<MemoryRouter initialEntries={["/settings"]}><ProtectedRoute><h1>My settings</h1></ProtectedRoute></MemoryRouter>);
  expect(screen.getByRole("heading", { name: "My settings" })).toBeInTheDocument();
});
function Destination() { const location = useLocation(); return <p>{location.pathname}{location.search}</p>; }
it.each([
  ["admin", [["/dashboard/staff/attendance", "/attendance"], ["/dashboard/pm/expenses", "/expenses"]]],
  ["super_admin", [["/attendance", "/admin"], ["/expenses", "/admin"], ["/dashboard/staff/attendance", "/admin"]]],
])("redirects obsolete personal and duplicate routes for %s", (role, personal) => {
  state.user = { role, effective_permissions: [], talent: undefined };
  const paths = [["/settings", "/admin/settings"], ["/dashboard/settings", "/admin/settings"], ["/workforce/manage", "/admin/workforce"], ["/approvals", "/admin/workforce?tab=approvals"], ...personal];
  for (const [path, destination] of paths) {
    const view = render(<MemoryRouter initialEntries={[path]}><Routes><Route path={path} element={<ProtectedRoute requiredPermission="not_granted"><p>Obsolete form</p></ProtectedRoute>} /><Route path="*" element={<Destination />} /></Routes></MemoryRouter>);
    expect(screen.getByText(destination)).toBeInTheDocument(); expect(screen.queryByText("Obsolete form")).not.toBeInTheDocument(); view.unmount();
  }
});

it("sends talents home from Attendance, which they don't have", () => {
  state.user = { role: "talent", effective_permissions: [], talent: { is_onboarded: true } };
  render(<MemoryRouter initialEntries={["/attendance"]}><Routes><Route path="/attendance" element={<ProtectedRoute><p>Clock</p></ProtectedRoute>} /><Route path="*" element={<Destination />} /></Routes></MemoryRouter>);
  expect(screen.getByText("/dashboard/talent")).toBeInTheDocument();
});

it("admits a known custom employee to staff pages without opening admin routes", () => {
  const custom = { role: "finance_reviewer", role_details: { name: "Finance Reviewer", is_system: false }, effective_permissions: [], talent: undefined };
  Object.assign(state.user, custom);
  const view = render(<MemoryRouter><ProtectedRoute requiredRole="staff" allowCustomEmployee><h1>Employee profile</h1></ProtectedRoute></MemoryRouter>);
  expect(screen.getByRole("heading", { name: "Employee profile" })).toBeInTheDocument(); view.unmount();
  render(<MemoryRouter><Routes><Route path="/" element={<ProtectedRoute requiredRole="admin"><h1>Admin</h1></ProtectedRoute>} /><Route path="/dashboard/staff" element={<h1>Employee home</h1>} /></Routes></MemoryRouter>);
  expect(screen.getByRole("heading", { name: "Employee home" })).toBeInTheDocument();
});

it("sends users to the selected organization's role dashboard instead of the login page", () => {
  state.user = { role: "staff", effective_permissions: [], talent: undefined };
  render(<MemoryRouter initialEntries={["/admin"]}><Routes><Route path="/admin" element={<ProtectedRoute requiredRole="admin"><h1>Admin</h1></ProtectedRoute>} /><Route path="/dashboard/staff" element={<h1>Staff home</h1>} /><Route path="/login" element={<h1>Login</h1>} /></Routes></MemoryRouter>);
  expect(screen.getByRole("heading", { name: "Staff home" })).toBeInTheDocument();
});

it("sends a managed role on another persona's page to its own home instead of denying", () => {
  state.user = { role: "super_admin", role_details: { name: "Super Admin", permissions_managed: true }, effective_permissions: ["hr.super_admin", "hr.admin"], talent: undefined } as typeof state.user;
  render(<MemoryRouter initialEntries={["/dashboard/talent/jobs"]}><Routes><Route path="/dashboard/talent/jobs" element={<ProtectedRoute requiredRole="talent"><h1>Talent jobs</h1></ProtectedRoute>} /><Route path="*" element={<Destination />} /></Routes></MemoryRouter>);
  expect(screen.getByText("/admin")).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it.each([["admin", "/admin/payslips"], ["super_admin", "/admin/payslips"], ["project_manager", "/dashboard/pm/payslips"], ["talent", "/dashboard/talent"]])("sends %s from the payslips address in a notice to %s", (role, destination) => {
  state.user = { role, effective_permissions: [], talent: undefined };
  render(<MemoryRouter initialEntries={["/dashboard/staff/payslips"]}><Routes><Route path="/dashboard/staff/payslips" element={<ProtectedRoute requiredRole="staff" allowCustomEmployee><h1>Payslips</h1></ProtectedRoute>} /><Route path="*" element={<Destination />} /></Routes></MemoryRouter>);
  expect(screen.getByText(destination)).toBeInTheDocument();
});

it("opens payroll to staff with a payroll permission and to nobody else, admins included", () => {
  const show = () => render(<MemoryRouter initialEntries={["/admin/payroll/people"]}><Routes><Route path="/admin/payroll/people" element={<ProtectedRoute anyPermissions={payrollPermissions}><h1>Pay</h1></ProtectedRoute>} /></Routes></MemoryRouter>);
  const managed = { name: "Role", permissions_managed: true };
  state.user = { role: "staff", role_details: managed, effective_permissions: ["hr.staff", "hr.payroll.prepare"], talent: undefined } as typeof state.user;
  const view = show(); expect(screen.getByRole("heading", { name: "Pay" })).toBeInTheDocument(); view.unmount();
  state.user = { role: "admin", role_details: managed, effective_permissions: ["hr.admin"], talent: undefined } as typeof state.user;
  show(); expect(screen.getByRole("alert")).toHaveTextContent("Access denied"); expect(screen.queryByRole("heading", { name: "Pay" })).not.toBeInTheDocument();
});
