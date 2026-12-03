import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { MemoryRouter } from "react-router-dom";
import {
  QueryClient,
  QueryClientProvider,
  useQueryClient,
} from "@tanstack/react-query";
import { AuthProvider } from "../hooks/useAuthContext";
import OrganizationBoundary from "../components/OrganizationBoundary";
import api from "@stechad/platform-client/apiService";
function Workspace() {
  const cache = useQueryClient();
  return (
    <>
      <h1>HR records</h1>
      <button
        onClick={() => {
          cache.setQueryData(["private"], "Salary");
          void api.get("staff/profile").catch(() => {});
        }}
      >
        Load HR profile
      </button>
    </>
  );
}
it("unmounts revoked HR access and clears cached records while preserving selected organization and sign-in", async () => {
  let revoked = false;
  api.setToken("global-identity");
  api.setOrganization("a");
  api.api.defaults.adapter = async (config) => {
    if (config.url === "/staff/profile") {
      revoked = true;
      throw {
        config,
        response: {
          status: 403,
          data: {
            code: "PRODUCT_ASSIGNMENT_REQUIRED",
            message: "HR assignment required.",
          },
        },
      };
    }
    expect(config.url).toBe("/auth/me");
    expect(config.headers["X-Organization-Id"]).toBe("a");
    return {
      config,
      data: {
        success: true,
        data: {
          user: {
            user_id: "u",
            role: revoked ? null : "staff",
            effective_permissions: [],
          },
          organizations: [{ organization_id: "a", name: "Alpha" }],
          active_organization_id: "a",
        },
      },
      status: 200,
      statusText: "OK",
      headers: {},
    };
  };
  const cache = new QueryClient();
  render(
    <MemoryRouter>
      <QueryClientProvider client={cache}>
        <AuthProvider>
          <OrganizationBoundary>
            <Workspace />
          </OrganizationBoundary>
        </AuthProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
  fireEvent.click(
    await screen.findByRole("button", { name: "Load HR profile" }),
  );
  expect(
    await screen.findByRole("link", { name: "Organization products" }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("heading", { name: "HR records" }),
  ).not.toBeInTheDocument();
  expect(cache.getQueryData(["private"])).toBeUndefined();
  expect(api.getToken()).toBe("global-identity");
  expect(api.getOrganization()).toBe("a");
});
