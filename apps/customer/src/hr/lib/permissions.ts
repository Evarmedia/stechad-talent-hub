export type PermissionUser = { effective_permissions?: string[]; role?: string; role_details?: { name?: string; is_system?: boolean; role_key?: string; permissions_managed?: boolean } } | null | undefined;
export const normalizePermission = (key: string) => key === "create_project" ? "create_projects" : key;
// Pay is private: only HR super admins and people given these two see it. Super admins hold both even when their saved
// role predates them, and the old "*" wildcard, which plain admins have too, never opens it. The server checks the same.
export const payrollPermissions = ["hr.payroll.prepare", "hr.payroll.approve"];
export const impliedPermission = (key: string, held: string[]) => payrollPermissions.includes(key) && held.includes("hr.super_admin");
export const permissionHints: Record<string, string> = {
  "hr.payroll.prepare": "Sees and edits everyone's pay, decides bank changes and submits payroll.",
  "hr.payroll.approve": "Sees everyone's pay, decides bank changes and approves payroll that someone else prepared.",
};
export const can = (user: PermissionUser, permission: string) => {
  if (!user) return false;
  const held = user.effective_permissions?.map(normalizePermission) || [];
  if (payrollPermissions.includes(permission)) return canUseHRSurface(user, ["super_admin"]) || held.includes(permission);
  return (!managedPermissions(user) && held.includes("*")) || held.includes(normalizePermission(permission));
};
export const canAny = (user: PermissionUser, permissions: string[]) => permissions.some((key) => can(user, key));
export const managementPermissions = ["manage_staff", "manage_departments", "manage_kpis"];
export const approvalPermissions = ["approve_leave", "approve_expenses", "verify_receipts", "approve_invoices"];
export const workforcePermissions = [...managementPermissions, ...approvalPermissions];

export const approvalPermission = (type: string, action: string) => type === "leave" ? "approve_leave" : type === "invoice" ? "approve_invoices" : ["receipt_verified", "paid"].includes(action) ? "verify_receipts" : "approve_expenses";

export const isAdmin = (user: PermissionUser) => Boolean(user && ["admin", "super_admin"].includes(user.role || ""));
// Admins clock in and claim expenses like other employees; only the Super Admin has no personal attendance or expenses.
export const hasPersonalWorkforce = (user: PermissionUser) => Boolean(user && user.role !== "super_admin");
// Who clocks in. Talents don't: to give it back to them, take "talent" out here and in the backend's `utils/personalWorkforce.js`.
export const tracksAttendance = (user: PermissionUser) => hasPersonalWorkforce(user) && user?.role !== "talent";
export const approvalDestination = (user: PermissionUser) => isAdmin(user) ? "/admin/workforce?tab=approvals" : "/workforce/manage?tab=approvals";
export const adminRedirectForPath = (user: PermissionUser, pathname: string, search = "") => {
  if (!isAdmin(user) || (managedPermissions(user) && !can(user, "hr.admin"))) return null;
  if (["/settings", "/dashboard/settings"].includes(pathname)) return "/admin/settings";
  if (pathname === "/workforce/manage") return `/admin/workforce${search}`;
  if (["/approvals", "/dashboard/staff/approvals", "/dashboard/pm/approvals"].includes(pathname)) return "/admin/workforce?tab=approvals";
  const attendance = ["/attendance", "/dashboard/staff/attendance", "/dashboard/pm/attendance"].includes(pathname);
  const expenses = ["/expenses", "/dashboard/staff/expenses", "/dashboard/pm/expenses"].includes(pathname);
  if ((attendance || expenses) && !hasPersonalWorkforce(user)) return "/admin";
  if (attendance && pathname !== "/attendance") return "/attendance";
  if (expenses && pathname !== "/expenses") return "/expenses";
  return null;
};

export const isCustomEmployee = (user: PermissionUser) => Boolean(user?.role_details?.is_system === false && !["admin", "super_admin", "project_manager", "staff", "talent"].includes(user?.role || ""));
const ROLE_NAMES = { super_admin: "Super Admin", admin: "Admin", project_manager: "Manager", talent: "Talent", staff: "Staff" };
export type StandardRole = keyof typeof ROLE_NAMES;
// What this organization calls a standard role (the session carries the names), for screens that name the role itself.
export const roleTitle = (user: { role_names?: Partial<Record<StandardRole, string>> | null } | null | undefined, role: StandardRole) => user?.role_names?.[role] || ROLE_NAMES[role];
// A person's own role.
export const roleName = (user: { role?: string; role_details?: { name?: string } } | null | undefined) => user?.role_details?.name || ROLE_NAMES[user?.role as StandardRole] || user?.role?.replace(/_/g, " ") || "Team member";
// "Head of Delivery" becomes "Heads of Delivery".
// shortcut: English endings only, use Intl.PluralRules with stored plurals if roles are ever named in other languages.
export const plural = (name: string) => name.replace(/^.+?(?= of |$)/i, (word) => /s$/i.test(word) ? word : /man$/i.test(word) ? `${word.slice(0, -2)}en` : /[^aeiou]y$/i.test(word) ? `${word.slice(0, -1)}ies` : /(ch|sh|x|z)$/i.test(word) ? `${word}es` : `${word}s`);
export const personalBasePath = (user: PermissionUser) => isAdmin(user) ? "/admin" : user?.role === "project_manager" ? "/dashboard/pm" : user?.role === "talent" ? "/dashboard/talent" : "/dashboard/staff";

// A person's settings without leaving HR. "/settings" is the same page in the organization console.
export const settingsPath = (user: PermissionUser) => isAdmin(user) && canVisitHRPath(user, "/admin/settings") ? "/admin/settings" : "/dashboard/settings";

// Role names describe the workspace persona; managed permissions alone authorize surfaces.
export const managedPermissions = (user: PermissionUser) => user?.role_details?.permissions_managed === true;
export const canUseHRSurface = (user: PermissionUser, roles: string[]) => managedPermissions(user)
  ? roles.some(role => can(user, `hr.${role}`))
  : roles.includes(user?.role || "");
export const pathCapabilities = (path: string): string[] => {
  // Payroll is open to people without the admin workspace; its route and pages check the payroll permissions.
  if (/^\/admin\/payroll(\/|$)/.test(path)) return [];
  if (/^\/admin\/(talents|project-managers|jobs|applications|talent-vetting)(\/|$)/.test(path)) return ["hr.recruitment", "hr.recruitment.manage_all"];
  if (path === "/admin/projects") return ["hr.projects.manage_all"];
  if (path === "/admin/roles") return ["hr.super_admin"];
  if (path === "/admin" || path === "/admin/ask") return ["hr.admin", "hr.analytics"];
  if (/^\/admin(\/|$)/.test(path)) return ["hr.admin"];
  if (/^\/dashboard\/pm\/(post-job|manage-jobs|talents|applicants|applications|interviews)(\/|$)/.test(path)) return ["hr.project_manager", "hr.recruitment"];
  if (/^\/dashboard\/pm\/(projects|project-invoices)(\/|$)/.test(path)) return ["hr.project_manager", "hr.projects.manage_assigned"];
  return [];
};
export const canVisitHRPath = (user: PermissionUser, path: string) => !managedPermissions(user) || pathCapabilities(path).every(key => can(user, key));

export const hasHRResource = (user: PermissionUser, permission: string, legacyRoles: string[]) => managedPermissions(user) ? can(user, permission) : legacyRoles.includes(user?.role || "");
