import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "../hooks/useAuthContext";
import Workforce from "../hr/pages/dashboard/admin/Workforce";
import api from "@stechad/platform-client/apiService";
let actorPermissions: string[] = [];
let superAdminGrant = false;
let customGrant = false;
beforeEach(() => {
  actorPermissions = ["hr.admin", "hr.super_admin"];
  superAdminGrant = false;
  customGrant = false;
  api.setToken("managed");
  api.setOrganization("a");
  api.api.defaults.adapter = async (config) => {
    let data: unknown;
    if (config.url === "/auth/me")
      data = {
        user: {
          user_id: "u",
          role: "custom_hr_manager",
          role_details: { is_system: false, permissions_managed: true },
          effective_permissions: actorPermissions,
        },
        organizations: [{ organization_id: "a", name: "Alpha" }],
        active_organization_id: "a",
      };
    else if (config.url === "/admin/workforce")
      data = {
        staff: [],
        roles: [
          {
            role_id: "super",
            role_key: "super_admin",
            name: "Super Admin",
            is_system: true,
            permissions_managed: true,
            permission_keys: superAdminGrant ? ["approve_leave"] : [],
          },
          { role_id: "lead", role_key: "project_manager", name: "Team Lead", is_system: true, permissions_managed: true, permission_keys: [] },
          {
            role_id: "custom",
            role_key: "custom_reviewer",
            name: "Reviewer",
            is_system: false,
            permissions_managed: true,
            permission_keys: customGrant ? ["approve_leave"] : [],
          },
        ],
        permissions: [
          {
            id: "p1",
            key: "approve_leave",
            name: "Approve leave",
            super_admin: true,
            admin: false,
            project_manager: false,
            staff: false,
          },
        ],
        departments: [],
        kpiLibrary: [],
      };
    else if (config.url === "/admin/role-permissions/p1") {
      expect(JSON.parse(config.data)).toEqual({ super_admin: true });
      superAdminGrant = true;
      data = {};
    } else if (config.url === "/admin/roles/custom") {
      expect(JSON.parse(config.data)).toEqual({
        permission_keys: ["approve_leave"],
      });
      customGrant = true;
      data = {};
    } else throw new Error(`Unexpected ${config.url}`);
    return {
      config,
      data: { success: true, data },
      status: 200,
      statusText: "OK",
      headers: {},
    };
  };
});
function show() {
  return render(
    <MemoryRouter initialEntries={["/admin/workforce?tab=permissions"]}>
      <AuthProvider>
        <Workforce />
      </AuthProvider>
    </MemoryRouter>,
  );
}
it("shows actual managed Super Admin permissions and requires confirmation for capability-authorized edits", async () => {
  show();
  const toggle = await screen.findByRole("switch", {
    name: "Approve leave for Super Admin",
  });
  await waitFor(() => expect(toggle).toBeEnabled());
  expect(toggle).not.toBeChecked();
  expect(screen.getByRole("columnheader", { name: "Team Lead" })).toBeInTheDocument();
  expect(screen.getByRole("switch", { name: "Approve leave for Team Lead" })).toBeInTheDocument();
  expect(
    screen.queryByText(/Super Admin permissions are always enabled/),
  ).not.toBeInTheDocument();
  fireEvent.click(toggle);
  expect(superAdminGrant).toBe(false);
  fireEvent.click(
    await screen.findByRole("button", { name: "Confirm permission change" }),
  );
  await waitFor(() =>
    expect(
      screen.getByRole("switch", { name: "Approve leave for Super Admin" }),
    ).toBeChecked(),
  );
  fireEvent.click(
    screen.getByRole("switch", { name: "Approve leave for Reviewer" }),
  );
  expect(customGrant).toBe(false);
  fireEvent.click(
    await screen.findByRole("button", { name: "Confirm permission change" }),
  );
  await waitFor(() =>
    expect(
      screen.getByRole("switch", { name: "Approve leave for Reviewer" }),
    ).toBeChecked(),
  );
});
it("keeps protected managed edits unavailable to an admin persona without the explicit Super Admin capability", async () => {
  actorPermissions = ["hr.admin"];
  show();
  const toggle = await screen.findByRole("switch", {
    name: "Approve leave for Super Admin",
  });
  expect(toggle).not.toBeChecked();
  expect(toggle).toBeDisabled();
  expect(
    screen.getByRole("switch", { name: "Approve leave for Reviewer" }),
  ).toBeDisabled();
});
