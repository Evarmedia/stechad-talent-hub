import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { SidebarProvider, SidebarTrigger } from "@stechad/ui/sidebar";
import api from "@stechad/platform-client/apiService";
import type { Product } from "@stechad/platform-client/contracts/products";
import { ConsoleContext, type ConsoleState } from "../../workspace/console";
import type { PermissionUser } from "../lib/permissions";
import { PayrollContext, type PayrollStatus } from "../hooks/usePayroll";
import { AppSidebar } from "./app-sidebar";
const state = vi.hoisted(() => ({ user: { role: "admin", effective_permissions: ["*"] } as PermissionUser, organizations: [{ organization_id: "a", name: "BinaryFrame" }], activeOrganizationId: "a" }));
vi.mock("../../hooks/useAuthContext", () => ({ useAuthContext: () => state }));
vi.mock("../hooks/contexts/ChatContext", () => ({ useChatContext: () => ({ chats: [] }) }));
it.each(["admin", "super_admin"])("shows one Workforce and Settings destination for %s", (role) => {
  state.user = { role, effective_permissions: ["*"] };
  render(<MemoryRouter initialEntries={["/admin"]}><SidebarProvider><AppSidebar /></SidebarProvider></MemoryRouter>);
  expect(screen.getAllByRole("link", { name: "Workforce" })).toHaveLength(1);
  expect(screen.getAllByRole("link", { name: "Settings" })).toHaveLength(1);
  for (const name of ["Manage workforce", "Approvals", "My settings"]) expect(screen.queryByRole("link", { name })).not.toBeInTheDocument();
});
it("gives admins their own Attendance and Expenses right after Workforce, and the Super Admin neither", () => {
  state.user = { role: "admin", effective_permissions: ["*"] };
  const view = render(<MemoryRouter initialEntries={["/admin"]}><SidebarProvider><AppSidebar /></SidebarProvider></MemoryRouter>);
  const labels = screen.getAllByRole("link").map((link) => link.textContent?.trim());
  const at = labels.indexOf("Workforce");
  expect(labels.slice(at, at + 3)).toEqual(["Workforce", "Attendance", "Expenses"]);
  view.unmount();
  state.user = { role: "super_admin", effective_permissions: ["*"] };
  render(<MemoryRouter initialEntries={["/admin"]}><SidebarProvider><AppSidebar /></SidebarProvider></MemoryRouter>);
  for (const name of ["Attendance", "Expenses"]) expect(screen.queryByRole("link", { name })).not.toBeInTheDocument();
});
it("leaves Attendance out for talents, who keep their expenses", () => {
  state.user = { role: "talent", effective_permissions: ["submit_expenses"] };
  render(<MemoryRouter initialEntries={["/dashboard/talent"]}><SidebarProvider><AppSidebar /></SidebarProvider></MemoryRouter>);
  expect(screen.getByRole("link", { name: "Expenses" })).toBeInTheDocument(); expect(screen.queryByRole("link", { name: "Attendance" })).not.toBeInTheDocument();
});
it.each([["admin", "/admin/settings"], ["super_admin", "/admin/settings"], ["project_manager", "/dashboard/settings"], ["staff", "/dashboard/settings"], ["talent", "/dashboard/settings"]])("ends the %s menu with Settings, inside HR", (role, href) => {
  state.user = { role, effective_permissions: ["*"] };
  render(<MemoryRouter><SidebarProvider><AppSidebar /></SidebarProvider></MemoryRouter>);
  const last = screen.getAllByRole("link").at(-1)!; expect(last).toHaveTextContent("Settings"); expect(last).toHaveAttribute("href", href);
});
it("sends an admin whose role can't open the admin workspace to the settings they can open", () => {
  state.user = { role: "admin", role_details: { permissions_managed: true }, effective_permissions: ["hr.recruitment"] };
  render(<MemoryRouter><SidebarProvider><AppSidebar /></SidebarProvider></MemoryRouter>);
  expect(screen.getByRole("link", { name: "Settings" })).toHaveAttribute("href", "/dashboard/settings");
});
it("keeps delegated workforce and personal workflows for staff", () => {
  state.user = { role: "staff", effective_permissions: ["manage_staff", "approve_leave", "submit_expenses"] };
  render(<MemoryRouter><SidebarProvider><AppSidebar /></SidebarProvider></MemoryRouter>);
  for (const name of ["Manage workforce", "Attendance", "Expenses", "Settings"]) expect(screen.getByRole("link", { name })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Approvals" })).not.toBeInTheDocument();
});
it.each(["project_manager", "staff", "talent", "custom"])("uses Workforce for approval-only %s accounts", (role) => {
  state.user = { role, effective_permissions: ["approve_leave"] };
  render(<MemoryRouter><SidebarProvider><AppSidebar /></SidebarProvider></MemoryRouter>);
  expect(screen.getByRole("link", { name: "Manage workforce" })).toHaveAttribute("href", "/workforce/manage");
  expect(screen.queryByRole("link", { name: "Approvals" })).not.toBeInTheDocument();
});
it("does not show Workforce without management or approval permissions", () => {
  state.user = { role: "project_manager", effective_permissions: ["create_projects"] };
  render(<MemoryRouter><SidebarProvider><AppSidebar /></SidebarProvider></MemoryRouter>);
  expect(screen.queryByRole("link", { name: "Manage workforce" })).not.toBeInTheDocument();
});

it("names role pages after the organization's own names", () => {
  for (const [role_names, labels] of [[undefined, ["Managers", "Talents", "Talent Vetting", "Admin Profile"]], [{ project_manager: "Team Lead", talent: "Engineer", admin: "Office lead" }, ["Team Leads", "Engineers", "Engineer Vetting", "Office lead Profile"]]] as const) {
    state.user = { role: "admin", effective_permissions: ["*"], role_names } as PermissionUser;
    const view = render(<MemoryRouter initialEntries={["/admin"]}><SidebarProvider><AppSidebar /></SidebarProvider></MemoryRouter>);
    labels.forEach((name, i) => expect(screen.getByRole("link", { name })).toHaveAttribute("href", ["/admin/project-managers", "/admin/talents", "/admin/talent-vetting", "/admin/profile"][i]));
    view.unmount();
  }
});
it("gives custom roles the employee navigation and their saved name", () => {
  state.user = { role: "finance_reviewer", role_details: { name: "Finance Reviewer", is_system: false }, effective_permissions: ["approve_leave"] };
  render(<MemoryRouter initialEntries={["/dashboard/staff"]}><SidebarProvider><AppSidebar /></SidebarProvider></MemoryRouter>);
  for (const name of ["Dashboard", "Attendance", "Leave", "KPIs", "Holidays & Birthdays", "Profile", "Messages", "Settings", "Manage workforce"]) expect(screen.getByRole("link", { name })).toBeInTheDocument();
  expect(screen.getByText("Finance Reviewer", { exact: true })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Workforce" })).not.toBeInTheDocument();
});

const consoleState: ConsoleState = {
  catalog: { can_manage: true, products: [{ product_key: "hr", name: "HR", status: "available" }, { product_key: "crm", name: "CRM", status: "coming_soon" }] as Product[] },
  loading: false, error: "", reload: () => {}, pendingJoins: 2, talentPage: false, pendingSignups: 0, setPendingSignups: () => {},
};
const width = window.innerWidth;
afterEach(() => { window.innerWidth = width; });

it("heads the HR sidebar with the product, organization and role, without a duplicate products link", () => {
  state.user = { role: "staff", effective_permissions: [] };
  render(<MemoryRouter initialEntries={["/dashboard/staff"]}><SidebarProvider><AppSidebar /></SidebarProvider></MemoryRouter>);
  expect(screen.getByText("HR", { exact: true })).toBeInTheDocument();
  expect(screen.getByText("BinaryFrame")).toBeInTheDocument();
  expect(screen.getByText("Staff", { exact: true })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Organization products" })).not.toBeInTheDocument();
  expect(screen.queryByText("Organization", { exact: true })).not.toBeInTheDocument();
});

it("moves the console links into the HR menu on phones", async () => {
  window.innerWidth = 390;
  state.user = { role: "staff", effective_permissions: [] };
  render(<MemoryRouter initialEntries={["/dashboard/staff"]}><ConsoleContext.Provider value={consoleState}><SidebarProvider><SidebarTrigger /><AppSidebar /></SidebarProvider></ConsoleContext.Provider></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name: "Toggle Sidebar" }));
  const menu = await screen.findByRole("dialog");
  expect(within(menu).getByText("Organization", { exact: true })).toBeInTheDocument();
  expect(within(menu).getByRole("link", { name: /CRM\s*Soon/ })).toHaveAttribute("href", "/organization/products/crm");
  expect(within(menu).getByRole("link", { name: /Members/ })).toHaveAttribute("href", "/organization/members");
  expect(within(menu).getByLabelText("2 waiting to join")).toBeInTheDocument();
  expect(within(menu).getByRole("link", { name: "Billing" })).toHaveAttribute("href", "/organization/billing");
  expect(within(menu).getByRole("link", { name: "Organization settings" })).toHaveAttribute("href", "/organization/settings");
});

it("shows the person's own role, not one read from the URL", () => {
  state.user = { role: "super_admin", effective_permissions: ["*"] };
  render(<MemoryRouter initialEntries={["/admin/talents"]}><SidebarProvider><AppSidebar /></SidebarProvider></MemoryRouter>);
  expect(screen.getByText("Super Admin", { exact: true })).toBeInTheDocument();
  expect(screen.queryByText("Talent", { exact: true })).not.toBeInTheDocument();
});

const withPayroll = (change: Partial<PayrollStatus>, path = "/admin") => render(<MemoryRouter initialEntries={[path]}><PayrollContext.Provider value={{ data: { enabled: true, included: true, can_prepare: true, can_approve: false, is_payee: true, wallet: null, ...change }, loading: false, error: "", reload: () => {} }}><SidebarProvider><AppSidebar /></SidebarProvider></PayrollContext.Provider></MemoryRouter>);
it("puts Payroll by Workforce for admins the server lets in", () => {
  state.user = { role: "super_admin", effective_permissions: ["*"] };
  withPayroll({});
  const labels = screen.getAllByRole("link").map((link) => link.textContent?.trim());
  expect(labels[labels.indexOf("Workforce") + 1]).toBe("Payroll");
  expect(screen.getByRole("link", { name: "Payroll" })).toHaveAttribute("href", "/admin/payroll");
});
it("shows Payroll to staff who only approve it", () => {
  state.user = { role: "staff", effective_permissions: ["hr.payroll.approve"] };
  withPayroll({ can_prepare: false, can_approve: true }, "/admin/payroll/people");
  expect(screen.getByRole("link", { name: "Payroll" })).toHaveClass("bg-red-700");
});
it.each([
  ["the wallet application on a plan without payroll", { included: false }],
  ["an open wallet while payroll is off", { enabled: false, wallet: { status: "active" } }],
  ["an open wallet for someone who only approves, after the plan ended", { included: false, can_prepare: false, can_approve: true, wallet: { status: "frozen" } }],
])("links Payroll straight to %s", (_, change) => {
  state.user = { role: "super_admin", effective_permissions: ["*"] };
  withPayroll({ is_payee: false, ...change });
  expect(screen.getByRole("link", { name: "Payroll" })).toHaveAttribute("href", "/admin/payroll/wallet");
});
it.each([{ enabled: false }, { enabled: false, wallet: { status: "creating" } }, { included: false, can_prepare: false, can_approve: true }, { can_prepare: false }, { can_prepare: false, wallet: { status: "active" } }])("hides Payroll when the server says %o", (change) => {
  state.user = { role: "super_admin", effective_permissions: ["*"] };
  withPayroll({ is_payee: false, ...change });
  expect(screen.getByRole("link", { name: "Workforce" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Payroll" })).not.toBeInTheDocument();
});
describe("Payslips", () => {
  const answer = (rows: unknown[]) => { const get = vi.spyOn(api, "get").mockResolvedValue({ data: rows } as never); return get; };
  afterEach(() => { vi.restoreAllMocks(); });
  it.each([["staff", "/dashboard/staff"], ["project_manager", "/dashboard/pm"], ["super_admin", "/admin"], ["custom_driver", "/dashboard/staff"]])("is in the menu of %s, at their own address", (role, base) => {
    const get = answer([]); state.user = { role, effective_permissions: role === "super_admin" ? ["*"] : [], role_details: { is_system: role !== "custom_driver" } };
    withPayroll({ can_prepare: false }, base);
    expect(screen.getByRole("link", { name: "Payslips" })).toHaveAttribute("href", `${base}/payslips`); expect(get).not.toHaveBeenCalled();
  });
  it("is never in a talent's menu", () => {
    const get = answer([{ id: "p1" }]); state.user = { role: "talent", effective_permissions: [] };
    withPayroll({ can_prepare: false, is_payee: false, enabled: false }, "/dashboard/talent");
    expect(screen.queryByRole("link", { name: "Payslips" })).not.toBeInTheDocument(); expect(get).not.toHaveBeenCalled();
  });
  it.each([{ enabled: false }, { included: false }])("stays with %o only for people who have some", async (change) => {
    state.user = { role: "staff", effective_permissions: [] };
    const none = answer([]), view = withPayroll(change, "/dashboard/staff");
    await vi.waitFor(() => expect(none).toHaveBeenCalledWith("payroll/me/payslips", {})); expect(screen.queryByRole("link", { name: "Payslips" })).not.toBeInTheDocument();
    view.unmount(); answer([{ id: "p1" }]); withPayroll(change, "/dashboard/staff");
    expect(await screen.findByRole("link", { name: "Payslips" })).toBeInTheDocument();
  });
});
