import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "../hooks/useAuthContext";
import ProtectedRoute from "../hr/components/ProtectedRoute";
import api from "@stechad/platform-client/apiService";
let role = "admin";
let permissions: string[] = [];
beforeEach(() => {
  api.setToken("member");
  api.setOrganization("a");
  permissions = [];
  role = "admin";
  api.api.defaults.adapter = async (config) => ({
    config,
    data: {
      success: true,
      data: {
        user: {
          user_id: "u",
          role,
          role_details: {
            is_system: role === "admin",
            permissions_managed: true,
          },
          effective_permissions: permissions,
        },
        organizations: [{ organization_id: "a", name: "Alpha" }],
        active_organization_id: "a",
      },
    },
    status: 200,
    statusText: "OK",
    headers: {},
  });
});
function show() {
  return render(
    <MemoryRouter initialEntries={["/admin"]}>
      <AuthProvider>
        <Routes>
          <Route
            path="/admin"
            element={
              <ProtectedRoute requiredRole={["admin", "super_admin"]}>
                <h1>Admin workspace</h1>
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<h1>Staff workspace</h1>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}
it("does not infer managed admin surface access from the admin role key", async () => {
  show();
  expect(await screen.findByRole("alert")).toHaveTextContent("Access denied");
  expect(
    screen.queryByRole("heading", { name: "Admin workspace" }),
  ).not.toBeInTheDocument();
});
it("allows an explicit admin capability for a custom role without changing its Staff persona", async () => {
  role = "custom_reviewer";
  permissions = ["hr.admin", "hr.analytics"];
  show();
  expect(
    await screen.findByRole("heading", { name: "Admin workspace" }),
  ).toBeInTheDocument();
});

it("revalidates a managed custom Staff dashboard when its explicit capability is removed and restored", async () => {
  role = "custom_staff_reviewer";
  permissions = ["hr.staff"];
  render(
    <MemoryRouter initialEntries={["/dashboard/staff"]}>
      <AuthProvider>
        <ProtectedRoute requiredRole="staff" allowCustomEmployee>
          <h1>Staff dashboard</h1>
        </ProtectedRoute>
      </AuthProvider>
    </MemoryRouter>,
  );
  expect(await screen.findByRole("heading", { name: "Staff dashboard" })).toBeInTheDocument();
  permissions = [];
  fireEvent.focus(window);
  expect(await screen.findByRole("alert")).toHaveTextContent("Access denied");
  expect(screen.queryByRole("heading", { name: "Staff dashboard" })).not.toBeInTheDocument();
  permissions = ["hr.staff"];
  fireEvent.focus(window);
  expect(await screen.findByRole("heading", { name: "Staff dashboard" })).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
});
