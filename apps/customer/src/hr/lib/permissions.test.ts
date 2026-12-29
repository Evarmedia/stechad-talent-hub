import { describe, it, expect } from "vitest";
import { can, canAny, canVisitHRPath, impliedPermission, plural, roleName, roleTitle } from "./permissions";
describe("effective permissions", () => {
  it("accepts canonical and legacy project grants and supports the wildcard", () => {
    expect(can({ effective_permissions: ["create_project"] }, "create_projects")).toBe(true);
    expect(can({ effective_permissions: ["create_projects"] }, "create_project")).toBe(true);
    expect(can({ effective_permissions: ["*"] }, "manage_staff")).toBe(true);
  });
  it("does not infer access from an admin role or missing permission data", () => {
    expect(can({ role: "admin", effective_permissions: [] }, "create_projects")).toBe(false);
    expect(can(null, "manage_staff")).toBe(false);
    expect(canAny({ effective_permissions: ["manage_kpis"] }, ["manage_staff", "manage_kpis"])).toBe(true);
  });
});
describe("payroll permissions", () => {
  const managed = { permissions_managed: true };
  it("gives HR super admins both, whatever their saved role lists", () => {
    for (const key of ["hr.payroll.prepare", "hr.payroll.approve"]) {
      expect(can({ role: "super_admin", role_details: managed, effective_permissions: ["hr.super_admin", "hr.admin"] }, key)).toBe(true);
      expect(can({ role: "super_admin", effective_permissions: ["*"] }, key)).toBe(true);
      expect(impliedPermission(key, ["hr.super_admin"])).toBe(true);
    }
    expect(impliedPermission("hr.payroll.prepare", ["hr.admin"])).toBe(false);
    expect(impliedPermission("hr.analytics", ["hr.super_admin"])).toBe(false);
  });
  it("keeps pay from other admins, the wildcard included", () => {
    expect(can({ role: "admin", role_details: managed, effective_permissions: ["hr.admin"] }, "hr.payroll.prepare")).toBe(false);
    expect(can({ role: "admin", effective_permissions: ["*"] }, "hr.payroll.approve")).toBe(false);
  });
  it("opens the payroll pages, and no other admin page, to staff who were given one of them", () => {
    const user = { role: "staff", role_details: managed, effective_permissions: ["hr.staff", "hr.payroll.approve"] };
    expect(can(user, "hr.payroll.approve")).toBe(true);
    expect(can(user, "hr.payroll.prepare")).toBe(false);
    expect(canVisitHRPath(user, "/admin/payroll/bank-changes")).toBe(true);
    expect(canVisitHRPath(user, "/admin/users")).toBe(false);
  });
});
describe("role names", () => {
  it("uses the names the organization chose, and the defaults when it has none", () => {
    const user = { role_names: { project_manager: "Team Lead", talent: "Engineer" } };
    expect(roleTitle(user, "project_manager")).toBe("Team Lead"); expect(roleTitle(user, "talent")).toBe("Engineer"); expect(roleTitle(user, "staff")).toBe("Staff");
    for (const none of [null, {}, { role_names: null }]) expect(roleTitle(none, "project_manager")).toBe("Manager");
    expect(roleName({ role: "project_manager" })).toBe("Manager"); expect(roleName({ role: "project_manager", role_details: { name: "Site lead" } })).toBe("Site lead");
  });
  it("makes plurals", () => { expect(["Manager", "Team Lead", "Deputy", "Attorney", "Operations", "Coach", "Foreman", "Head of Delivery"].map(plural)).toEqual(["Managers", "Team Leads", "Deputies", "Attorneys", "Operations", "Coaches", "Foremen", "Heads of Delivery"]); });
});
