import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import api from "@stechad/platform-client/apiService";
import App from "../App";
const product = {
  product_key: "hr",
  name: "HR",
  description: "Employment operations",
  status: "available",
  self_service: true,
  activation: null,
  assignment: null,
  can_access: false,
};
const joinRequests = (url?: string) => url === "/organizations/a/join-requests";
beforeEach(() => {
  window.history.replaceState({}, "", "/organization/products");
  sessionStorage.clear();
  api.setToken("member");
  api.setOrganization("a");
});
it("lands on the first product and sets it up without requesting HR records", async () => {
  let active = false;
  api.api.defaults.adapter = async (config) => {
    expect(config.headers["X-Organization-Id"]).toBe("a");
    let data: unknown;
    if (config.url === "/auth/me")
      data = {
        user: { user_id: "owner", role: null },
        organizations: [{ organization_id: "a", name: "Alpha" }],
        active_organization_id: "a",
      };
    else if (config.url === "/organizations/a/products/hr/activate") {
      active = true;
      data = { activation: { status: "active" }, roles: [] };
    } else if (config.url === "/organizations/a/products")
      data = {
        can_manage: true,
        products: [
          { ...product, activation: active ? { status: "active" } : null },
          { product_key: "crm", name: "CRM", status: "coming_soon" },
        ],
      };
    else if (joinRequests(config.url)) data = { requests: [] };
    else throw new Error(`HR data must not be requested: ${config.url}`);
    return {
      config,
      data: { success: true, data },
      status: 200,
      statusText: "OK",
      headers: {},
    };
  };
  render(<App />);
  expect(await screen.findByRole("heading", { name: "HR" })).toBeInTheDocument();
  expect(window.location.pathname).toBe("/organization/products/hr");
  expect(screen.getByRole("link", { name: /CRM\s*Soon/ })).toBeInTheDocument();
  expect(screen.getByText(/nobody, including you, gets access/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Set up HR" }));
  fireEvent.click(
    await screen.findByRole("button", { name: "Confirm activation" }),
  );
  expect(await screen.findByText("No access yet")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Assign yourself a role" })).toHaveAttribute("href", "/organization/products/hr/access");
  expect(screen.queryByRole("button", { name: "Set up HR" })).not.toBeInTheDocument();
  expect(api.getToken()).toBe("member");
});
it("requires an explicit confirmed member assignment and selected template adoption", async () => {
  let assigned = false;
  let adopted = false;
  api.api.defaults.adapter = async (config) => {
    let data: unknown;
    if (config.url === "/auth/me")
      data = {
        user: { user_id: "owner", role: null },
        organizations: [{ organization_id: "a", name: "Alpha" }],
        active_organization_id: "a",
      };
    else if (config.url === "/organizations/a/products")
      data = {
        can_manage: true,
        products: [{ ...product, activation: { status: "active" } }],
      };
    else if (config.url?.endsWith("/access"))
      data = {
        can_manage: true,
        roles: [
          {
            role_id: "staff",
            name: "Staff",
            permission_keys: ["submit_expenses"],
          },
        ],
        assignments: assigned
          ? [{ membership_id: "m", role_id: "staff", status: "active" }]
          : [],
        members: [
          {
            membership_id: "m",
            email: "member@example.test",
            status: "active",
          },
        ],
        permissions: [
          { permission_key: "submit_expenses", name: "Submit expenses" },
        ],
      };
    else if (config.url?.endsWith("/assignments/m")) {
      expect(JSON.parse(config.data)).toEqual({
        role_id: "staff",
        status: "active",
      });
      assigned = true;
      data = { assignment: {} };
    } else if (config.url?.endsWith("/template-preview"))
      data = {
        current_version: 1,
        latest_version: 2,
        changes: [
          {
            role_id: "staff",
            revision: "revision-1",
            template_key: "staff",
            from_version: 1,
            to_version: 2,
            current: { name: "Staff", description: "Local employment rules", permission_keys: [] },
            proposed: {
              name: "Team member",
              description: "Published employment rules",
              permission_keys: ["submit_expenses"],
            },
          },
        ],
        additions: [],
      };
    else if (config.url?.endsWith("/template-adoptions")) {
      expect(JSON.parse(config.data)).toEqual({
        version: 2,
        role_ids: ["staff"],
        expected_revisions: { staff: "revision-1" },
        add_missing: false,
      });
      adopted = true;
      data = { roles: [] };
    } else if (joinRequests(config.url)) data = { requests: [] };
    else throw new Error(`Unexpected transport ${config.url}`);
    return {
      config,
      data: { success: true, data },
      status: 200,
      statusText: "OK",
      headers: {},
    };
  };
  render(<App />);
  fireEvent.click(await screen.findByRole("link", { name: "Access" }));
  expect(window.location.pathname).toBe("/organization/products/hr/access");
  fireEvent.change(
    await screen.findByLabelText("Role for member@example.test"),
    { target: { value: "staff" } },
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Assign member@example.test" }),
  );
  expect(assigned).toBe(false);
  fireEvent.click(
    await screen.findByRole("button", { name: "Confirm assignment" }),
  );
  expect(await screen.findByText("Access updated.")).toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", { name: "Preview template changes" }),
  );
  expect(await screen.findByText("Current description: Local employment rules")).toBeInTheDocument();
  expect(screen.getByText("Proposed description: Published employment rules")).toBeInTheDocument();
  fireEvent.click(
    await screen.findByLabelText("Replace Staff with Team member"),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Adopt selected changes" }),
  );
  expect(adopted).toBe(false);
  fireEvent.click(
    await screen.findByRole("button", { name: "Confirm adoption" }),
  );
  expect(
    await screen.findByText("Selected template changes adopted."),
  ).toBeInTheDocument();
});
it("keeps ordinary members read-only and recovers catalog failures without losing identity", async () => {
  let failed = true;
  const paths: string[] = [];
  api.api.defaults.adapter = async (config) => {
    paths.push(config.url!);
    if (config.url === "/auth/me")
      return {
        config,
        data: {
          success: true,
          data: {
            user: { user_id: "member", role: null },
            organizations: [{ organization_id: "a", name: "Alpha" }],
            active_organization_id: "a",
          },
        },
        status: 200,
        statusText: "OK",
        headers: {},
      };
    if (config.url === "/organizations/a/products") {
      if (failed)
        throw {
          config,
          response: {
            status: 503,
            data: { message: "Products temporarily unavailable." },
          },
        };
      return {
        config,
        data: {
          success: true,
          data: { can_manage: false, products: [product] },
        },
        status: 200,
        statusText: "OK",
        headers: {},
      };
    }
    throw new Error(`Unexpected ${config.url}`);
  };
  render(<App />);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Products temporarily unavailable.",
  );
  failed = false;
  fireEvent.click(screen.getByRole("button", { name: "Retry products" }));
  expect(
    await screen.findByText(
      "HR is not set up for this organization yet. Ask an owner or administrator.",
    ),
  ).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Set up HR" })).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Access" })).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /Members/ })).not.toBeInTheDocument();
  expect(paths.some((path) => path.endsWith("/access"))).toBe(false);
  expect(api.getToken()).toBe("member");
});
it("preserves a failed role draft and focuses its first invalid field before saving", async () => {
  let rolesPosted = 0;
  api.api.defaults.adapter = async (config) => {
    let data: unknown;
    if (config.url === "/auth/me")
      data = {
        user: { user_id: "owner", role: null },
        organizations: [{ organization_id: "a", name: "Alpha" }],
        active_organization_id: "a",
      };
    else if (config.url === "/organizations/a/products")
      data = {
        can_manage: true,
        products: [{ ...product, activation: { status: "active" } }],
      };
    else if (config.url?.endsWith("/access"))
      data = {
        can_manage: true,
        roles: [],
        assignments: [],
        members: [],
        permissions: [
          { permission_key: "submit_expenses", name: "Submit expenses" },
        ],
      };
    else if (config.url?.endsWith("/roles")) {
      rolesPosted++;
      expect(JSON.parse(config.data)).toEqual({
        name: "Expense reviewer",
        description: "",
        permission_keys: ["submit_expenses"],
      });
      if (rolesPosted === 1)
        throw {
          config,
          response: {
            status: 503,
            data: { message: "Save unavailable. Retry." },
          },
        };
      data = { role: { role_id: "custom" } };
    } else if (joinRequests(config.url)) data = { requests: [] };
    else throw new Error(`Unexpected ${config.url}`);
    return {
      config,
      data: { success: true, data },
      status: 200,
      statusText: "OK",
      headers: {},
    };
  };
  render(<App />);
  fireEvent.click(await screen.findByRole("link", { name: "Access" }));
  fireEvent.click(await screen.findByRole("button", { name: "Create role" }));
  fireEvent.click(screen.getByRole("button", { name: "Save role" }));
  expect(screen.getByLabelText("Role name")).toHaveFocus();
  expect(rolesPosted).toBe(0);
  fireEvent.change(screen.getByLabelText("Role name"), {
    target: { value: "Expense reviewer" },
  });
  fireEvent.click(screen.getByLabelText("Submit expenses"));
  fireEvent.click(screen.getByRole("button", { name: "Save role" }));
  expect(
    await screen.findByText("Save unavailable. Retry."),
  ).toBeInTheDocument();
  expect(screen.getByLabelText("Role name")).toHaveValue("Expense reviewer");
  fireEvent.click(screen.getByRole("button", { name: "Save role" }));
  expect(await screen.findByText("Role saved.")).toBeInTheDocument();
});
it("explains the payroll permissions and shows them as always held by HR super admin roles", async () => {
  api.api.defaults.adapter = async (config) => {
    const data =
      config.url === "/auth/me"
        ? { user: { user_id: "owner", role: null }, organizations: [{ organization_id: "a", name: "Alpha" }], active_organization_id: "a" }
        : config.url === "/organizations/a/products"
          ? { can_manage: true, products: [{ ...product, activation: { status: "active" } }] }
          : config.url?.endsWith("/access")
            ? { can_manage: true, roles: [], assignments: [], members: [], permissions: [{ permission_key: "hr.super_admin", name: "Manage HR roles" }, { permission_key: "hr.payroll.prepare", name: "Prepare payroll" }] }
            : { requests: [] };
    return { config, data: { success: true, data }, status: 200, statusText: "OK", headers: {} };
  };
  render(<App />);
  fireEvent.click(await screen.findByRole("link", { name: "Access" }));
  fireEvent.click(await screen.findByRole("button", { name: "Create role" }));
  const prepare = screen.getByRole("checkbox", { name: "Prepare payroll" });
  expect(prepare).toHaveAccessibleDescription(/edits everyone's pay/);
  expect(prepare).not.toBeChecked();
  fireEvent.click(screen.getByRole("checkbox", { name: "Manage HR roles" }));
  expect(prepare).toBeChecked();
  expect(prepare).toBeDisabled();
});
it("discards a delayed product response after changing the selected organization", async () => {
  let release: () => void = () => {};
  let started = false;
  api.api.defaults.adapter = async (config) => {
    const org = config.headers["X-Organization-Id"];
    let data: unknown;
    if (config.url === "/auth/me")
      data = {
        user: { user_id: "member", role: null },
        organizations: [
          { organization_id: "a", name: "Alpha" },
          { organization_id: "b", name: "Beta" },
        ],
        active_organization_id: org,
      };
    else if (config.url === "/organizations/a/products") {
      started = true;
      await new Promise<void>((resolve) => {
        release = resolve;
      });
      data = {
        can_manage: false,
        products: [{ ...product, name: "Previous organization HR" }],
      };
    } else if (config.url === "/organizations/b/products")
      data = { can_manage: false, products: [] };
    else throw new Error(`Unexpected ${config.url}`);
    return {
      config,
      data: { success: true, data },
      status: 200,
      statusText: "OK",
      headers: {},
    };
  };
  render(<App />);
  await screen.findByRole("status");
  expect(started).toBe(true);
  fireEvent.change(screen.getByLabelText("Organization"), {
    target: { value: "b" },
  });
  expect(
    await screen.findByText(
      "No products are available yet. Contact your organization administrator.",
    ),
  ).toBeInTheDocument();
  release();
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(
    screen.queryByText("Previous organization HR"),
  ).not.toBeInTheDocument();
  expect(api.getOrganization()).toBe("b");
});
it("explains the last-HR-administrator constraint while preserving a rejected revocation", async () => {
  api.api.defaults.adapter = async (config) => {
    let data: unknown;
    if (config.url === "/auth/me")
      data = {
        user: { user_id: "owner", role: null },
        organizations: [{ organization_id: "a", name: "Alpha" }],
        active_organization_id: "a",
      };
    else if (config.url === "/organizations/a/products")
      data = {
        can_manage: true,
        products: [{ ...product, activation: { status: "active" } }],
      };
    else if (config.url?.endsWith("/access"))
      data = {
        can_manage: true,
        roles: [
          { role_id: "admin", name: "Admin", permission_keys: ["hr.admin"] },
        ],
        assignments: [
          { membership_id: "m", role_id: "admin", status: "active" },
        ],
        members: [
          {
            membership_id: "m",
            email: "last-admin@example.test",
            status: "active",
          },
        ],
        permissions: [],
      };
    else if (config.url?.endsWith("/assignments/m"))
      throw {
        config,
        response: {
          status: 409,
          data: {
            code: "LAST_HR_ADMIN_REQUIRED",
            message: "LAST_HR_ADMIN_REQUIRED",
          },
        },
      };
    else if (joinRequests(config.url)) data = { requests: [] };
    else throw new Error(`Unexpected ${config.url}`);
    return {
      config,
      data: { success: true, data },
      status: 200,
      statusText: "OK",
      headers: {},
    };
  };
  render(<App />);
  fireEvent.click(await screen.findByRole("link", { name: "Access" }));
  fireEvent.click(
    await screen.findByRole("button", {
      name: "Revoke last-admin@example.test",
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Confirm revocation" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Assign another active HR administrator before removing or changing the last administrator’s access.",
  );
  expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  expect(screen.getByLabelText("Role for last-admin@example.test")).toHaveValue(
    "admin",
  );
  expect(api.getToken()).toBe("member");
});
it("returns a signed-out product deep link to that product after sign-in", async () => {
  api.clearTokens();
  window.history.replaceState({}, "", "/organization/products/hr/access?source=direct");
  api.api.defaults.adapter = async (config) => {
    let data: unknown;
    if (config.url === "/auth/login")
      data = {
        user: {
          user_id: "owner",
          first_name: "Owner",
          last_name: "Member",
          role: null,
        },
        organizations: [{ organization_id: "a", name: "Alpha" }],
        active_organization_id: "a",
        token: "signed-in",
        refreshToken: "refresh",
      };
    else if (config.url === "/organizations/a/products")
      data = { can_manage: false, products: [product] };
    else throw new Error(`Unexpected ${config.url}`);
    return {
      config,
      data: { success: true, data },
      status: 200,
      statusText: "OK",
      headers: {},
    };
  };
  render(<App />);
  fireEvent.change(
    await screen.findByRole("textbox", { name: "Email address" }),
    { target: { value: "owner@example.test" } },
  );
  fireEvent.change(screen.getByPlaceholderText("Password"), {
    target: { value: "valid-password" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Login" }));
  expect(await screen.findByRole("heading", { name: "HR" })).toBeInTheDocument();
  expect(window.location.pathname + window.location.search).toBe(
    "/organization/products/hr/access?source=direct",
  );
  expect(screen.queryByRole("heading", { name: "HR access management" })).not.toBeInTheDocument();
});

it.each([false, true])("keeps an existing HR activation usable when the catalog is unavailable (assigned member: %s)", async (assigned) => {
  api.api.defaults.adapter = async (config) => {
    let data: unknown;
    if (config.url === "/auth/me") data = {
      user: { user_id: "owner", role: assigned ? "staff" : null },
      organizations: [{ organization_id: "a", name: "Alpha" }], active_organization_id: "a",
    };
    else if (config.url === "/organizations/a/products") data = {
      can_manage: true,
      products: [
        { ...product, status: "unavailable", activation: { status: "active" }, can_access: assigned },
        { product_key: "crm", name: "CRM", status: "coming_soon", self_service: true, activation: null, can_access: false },
      ],
    };
    else if (config.url?.endsWith("/access")) data = { can_manage: true, roles: [], assignments: [], members: [], permissions: [] };
    else if (joinRequests(config.url)) data = { requests: [] };
    else throw new Error(`Unexpected ${config.url}`);
    return { config, data: { success: true, data }, status: 200, statusText: "OK", headers: {} };
  };
  render(<App />);
  const manage = await screen.findByRole("link", { name: "Access" });
  expect(screen.queryByRole("button", { name: "Set up HR" })).not.toBeInTheDocument();
  if (assigned) expect(screen.getByRole("button", { name: "Open HR" })).toBeInTheDocument();
  else expect(screen.queryByRole("button", { name: "Open HR" })).not.toBeInTheDocument();
  fireEvent.click(manage);
  expect(await screen.findByRole("heading", { name: "HR access management" })).toBeInTheDocument();
});
