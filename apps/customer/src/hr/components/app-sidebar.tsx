import { can, canAny, isAdmin, hasPersonalWorkforce, workforcePermissions, isCustomEmployee, roleName, managedPermissions, canUseHRSurface, canVisitHRPath } from "../lib/permissions";

import { Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@stechad/ui/sidebar";
import { consoleLinks, useOptionalConsole } from "../../workspace/console";
import { useChatContext } from "../hooks/contexts/ChatContext";
import { useAuthContext } from "../../hooks/useAuthContext";
import { useRoleTitle } from "../hooks/useRoleTitle";
import { canOpenPayroll, canOpenWallet, useHasPayslips, usePayroll } from "../hooks/usePayroll";
import { Banknote, Briefcase, Calendar, CalendarDays, ClipboardList, Clock3, DollarSign, FileText, FolderKanban, Home, MessageSquare, Pickaxe, ReceiptText, ScrollText, Settings, ShieldCheck, Sparkles, TrendingUp, User, Users, type LucideIcon } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
type MenuItem = {
  icon: LucideIcon;
  label: string;
  to: string;
  superAdminOnly?: boolean;
  named?: (title: ReturnType<typeof useRoleTitle>) => string; // the shown label when it carries a role's name
};

const talentMenu: MenuItem[] = [
  { icon: Home, label: "Dashboard", to: "/dashboard/talent" },
  { icon: Briefcase, label: "Jobs", to: "/dashboard/talent/jobs" },
  { icon: FolderKanban, label: "Projects", to: "/dashboard/talent/projects" },
  { icon: ClipboardList, label: "Applications", to: "/dashboard/talent/applications" },
  { icon: Calendar, label: "Interviews", to: "/dashboard/talent/interviews" },
  { icon: DollarSign, label: "Invoices", to: "/dashboard/talent/invoices" },
  { icon: MessageSquare, label: "Messages", to: "/dashboard/talent/messages" },
  { icon: User, label: "Profile", to: "/dashboard/talent/profile" },
];

const staffMenu: MenuItem[] = [
  { icon: Home, label: "Dashboard", to: "/dashboard/staff" },
  { icon: Clock3, label: "Attendance", to: "/dashboard/staff/attendance" },
  { icon: CalendarDays, label: "Leave", to: "/dashboard/staff/leave" },
  { icon: ReceiptText, label: "Expenses", to: "/dashboard/staff/expenses" },
  { icon: ScrollText, label: "Payslips", to: "/dashboard/staff/payslips" },
  { icon: TrendingUp, label: "KPIs", to: "/dashboard/staff/kpis" },
  { icon: Calendar, label: "Holidays & Birthdays", to: "/dashboard/staff/holidays" },
  { icon: MessageSquare, label: "Messages", to: "/dashboard/staff/messages" },
  { icon: User, label: "Profile", to: "/dashboard/staff/profile" },
];

const pmMenu: MenuItem[] = [
  { icon: Home, label: "Dashboard", to: "/dashboard/pm" },
  { icon: FileText, label: "Post Job", to: "/dashboard/pm/post-job" },
  { icon: Briefcase, label: "Manage Jobs", to: "/dashboard/pm/manage-jobs" },
  { icon: Pickaxe, label: "Talents", to: "/dashboard/pm/talents", named: (title) => title("talent", true) },
  { icon: FolderKanban, label: "Projects", to: "/dashboard/pm/projects" },
  // { icon: DollarSign, label: "Project Invoices", to: "/dashboard/pm/project-invoices" },
  { icon: Clock3, label: "Attendance", to: "/dashboard/pm/attendance" },
  { icon: CalendarDays, label: "Leave", to: "/dashboard/pm/leave" },
  { icon: ReceiptText, label: "Expenses", to: "/dashboard/pm/expenses" },
  { icon: ScrollText, label: "Payslips", to: "/dashboard/pm/payslips" },
  { icon: TrendingUp, label: "KPIs", to: "/dashboard/pm/kpis" },
  { icon: Calendar, label: "Holidays & Birthdays", to: "/dashboard/pm/holidays" },
  { icon: Users, label: "Applications", to: "/dashboard/pm/applications" },
  { icon: Calendar, label: "Interviews", to: "/dashboard/pm/interviews" },
  { icon: MessageSquare, label: "Messages", to: "/dashboard/pm/messages" },
];

const adminMenu: MenuItem[] = [
  { icon: Home, label: "Overview", to: "/admin" },
  { icon: Pickaxe, label: "Talents", to: "/admin/talents", named: (title) => title("talent", true) },
  { icon: User, label: "Managers", to: "/admin/project-managers", named: (title) => title("project_manager", true) },
  { icon: FolderKanban, label: "Projects", to: "/admin/projects" },
  { icon: ShieldCheck, label: "Roles", to: "/admin/roles", superAdminOnly: true },
  { icon: ClipboardList, label: "Workforce", to: "/admin/workforce" },
  { icon: ScrollText, label: "Payslips", to: "/admin/payslips" },
  { icon: Briefcase, label: "Jobs", to: "/admin/jobs" },
  { icon: ClipboardList, label: "Applications", to: "/admin/applications" },
  { icon: ClipboardList, label: "Talent Vetting", to: "/admin/talent-vetting", named: (title) => `${title("talent")} Vetting` },
  { icon: Settings, label: "Settings", to: "/admin/settings" },
  { icon: Users, label: "Users", to: "/admin/users" },
  { icon: ClipboardList, label: "Audit Logs", to: "/admin/audit-logs" },
  { icon: CalendarDays, label: "Notifications", to: "/admin/notifications" },
  { icon: User, label: "Admin Profile", to: "/admin/profile", named: (title) => `${title("admin")} Profile` },
  { icon: MessageSquare, label: "Messages", to: "/admin/messages" },
  { icon: Sparkles, label: "Data answers", to: "/admin/ask" },
];

function getRoleMenu(pathname: string): MenuItem[] {
  if (pathname.startsWith("/dashboard/talent")) return talentMenu;
  if (pathname.startsWith("/dashboard/staff")) return staffMenu;
  if (pathname.startsWith("/dashboard/pm")) return pmMenu;
  if (pathname.startsWith("/admin")) return adminMenu;
  return [];
}

export function AppSidebar() {
  const { chats } = useChatContext();
  const unreadMessages = chats.reduce((total, chat) => total + (chat.unread_count || 0), 0);
  const { pathname } = useLocation();
  const { user, organizations, activeOrganizationId } = useAuthContext();
  const title = useRoleTitle();
  const payroll = usePayroll(), hasPayslips = useHasPayslips();
  const organizationName = organizations?.find((row) => row.organization_id === activeOrganizationId)?.name;
  const { isMobile, setOpenMobile } = useSidebar();
  const consoleState = useOptionalConsole();
  // On phones the console's icon rail is hidden, so its links live at the bottom of this menu.
  const consoleMenu = isMobile && consoleState ? consoleLinks(consoleState) : null;
  const basePath = ["admin", "super_admin"].includes(user?.role) ? "/admin" : user?.role === "project_manager" ? "/dashboard/pm" : user?.role === "talent" ? "/dashboard/talent" : "/dashboard/staff";
  const roleMenu = isCustomEmployee(user) ? staffMenu : ["admin", "super_admin", "staff", "project_manager", "talent"].includes(user?.role) ? getRoleMenu(basePath) : [];
  const menu = roleMenu.filter((item) =>
    (!item.superAdminOnly || canUseHRSurface(user, ["super_admin"])) && canVisitHRPath(user, item.to) && (!managedPermissions(user) || item.label !== "Expenses" || can(user, "submit_expenses")) && (item.label !== "Payslips" || hasPayslips),
  );
  if (!isAdmin(user) && canAny(user, workforcePermissions)) menu.push({ icon: ClipboardList, label: "Manage workforce", to: "/workforce/manage" });
  if (can(user, "create_projects") && !["admin", "super_admin", "project_manager"].includes(user?.role)) menu.push({ icon: FolderKanban, label: "Create projects", to: "/projects" });
  const personal: MenuItem[] = [];
  if (hasPersonalWorkforce(user) && !menu.some((item) => item.label === "Attendance")) personal.push({ icon: Clock3, label: "Attendance", to: "/attendance" });
  if (hasPersonalWorkforce(user) && can(user, "submit_expenses") && !menu.some((item) => item.label === "Expenses")) personal.push({ icon: ReceiptText, label: "Expenses", to: "/expenses" });
  // Sometimes only the wallet is open (see canOpenWallet), so the link goes straight there.
  if (canOpenWallet(payroll.data)) personal.push({ icon: Banknote, label: "Payroll", to: canOpenPayroll(payroll.data) ? "/admin/payroll" : "/admin/payroll/wallet" });
  // Admins see their own attendance and expenses, and Payroll, next to Workforce rather than at the end of a long menu.
  const workforceAt = isAdmin(user) ? menu.findIndex((item) => item.to === "/admin/workforce") : -1;
  menu.splice(workforceAt >= 0 ? workforceAt + 1 : menu.length, 0, ...personal);
  if (!isAdmin(user)) menu.push({ icon: Settings, label: "Settings", to: "/settings" });
  if (managedPermissions(user) && !isAdmin(user)) {
    adminMenu.filter(item => canVisitHRPath(user, item.to) && canUseHRSurface(user, item.superAdminOnly ? ["super_admin"] : ["admin", "super_admin"]) && !["Messages", "Admin Profile", "Settings", "Payslips"].includes(item.label)).forEach(item => menu.push(item));
  }
  const activeMenuPath = menu
    .filter((item) => pathname === item.to || pathname.startsWith(`${item.to}/`))
    .sort((first, second) => second.to.length - first.to.length)[0]?.to;
  
  // The person's role in this organization, never inferred from the URL they happen to be on.
  const roleLabel = roleName(user);

  return (
    <Sidebar className="hr-product-sidebar">
      <SidebarHeader className="hr-sidebar-header">
        <p className="hr-sidebar-product">HR</p>
        <p className="hr-sidebar-context">{organizationName && <span>{organizationName}</span>}<span className="hr-sidebar-role">{roleLabel}</span></p>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="sr-only">HR pages</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {menu.map((item) => {
                const isActive = item.to === activeMenuPath;
                return (
                  <SidebarMenuItem key={item.label}>
                    <SidebarMenuButton asChild isActive={isActive}>
                      <Link 
                        to={item.to} 
                        className={`flex items-center gap-2 transition-colors ${
                          isActive 
                            ? 'bg-red-700 text-white hover:bg-red-800' 
                            : 'hover:bg-red-100 hover:text-red-800'
                        }`}
                      >
                        <item.icon className="w-4 h-4" />
                        <span>{item.named?.(title) ?? item.label}</span>
                        {item.to.endsWith('/messages') && unreadMessages > 0 && <span className="ml-auto rounded-full bg-primary-light px-1.5 py-0.5 text-[10px] font-semibold text-primary" aria-label={`${unreadMessages} unread messages`}>{unreadMessages > 99 ? '99+' : unreadMessages}</span>}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        {consoleMenu && <SidebarGroup>
          <SidebarGroupLabel>Organization</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {[...consoleMenu.products, ...consoleMenu.organization].map((link) => (
                <SidebarMenuItem key={link.to}>
                  <SidebarMenuButton asChild>
                    <Link to={link.to} onClick={() => setOpenMobile(false)} className="flex items-center gap-2 hover:bg-red-100 hover:text-red-800">
                      <link.icon className="w-4 h-4" />
                      <span>{link.fullLabel || link.label}</span>
                      {link.note && <span className="ml-auto text-xs text-muted-foreground">{link.note}</span>}
                      {link.count ? <span className="ml-auto rounded-full bg-primary px-1.5 text-[10px] font-semibold text-white" aria-label={`${link.count} ${link.countLabel}`}>{link.count}</span> : null}
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>}
      </SidebarContent>
    </Sidebar>
  );
}
