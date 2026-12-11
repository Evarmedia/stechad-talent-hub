import { beforeEach, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { InternalAxiosRequestConfig } from "axios";
import api from "@stechad/platform-client/apiService";
import { AuthProvider } from "../hooks/useAuthContext";
import OrganizationBoundary from "../components/OrganizationBoundary";
import GetStarted from "./GetStarted";

// A small in-memory backend for the business sign-up journey.
let server: { verified: boolean; organizations: { organization_id: string; name: string }[]; calls: { method: string; url: string; body: unknown; organization?: string }[]; joinRequests: { request_id: string; status: string; organization: { name: string } }[] };
beforeEach(() => {
  localStorage.clear(); sessionStorage.clear(); api.clearTokens(); api.setOrganization(null);
  server = { verified: false, organizations: [], calls: [], joinRequests: [] };
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const url = String(config.url).replace(/^.*\/api\//, "").replace(/^\/+/, "");
    const method = String(config.method).toUpperCase();
    const body = config.data ? JSON.parse(config.data) : undefined;
    const organization = config.headers["X-Organization-Id"] as string | undefined;
    server.calls.push({ method, url, body, organization });
    const user = { user_id: "founder", email: "ada@example.test", first_name: "Ada", is_verified: server.verified, role: organization && server.calls.some((call) => call.url.includes("/assignments/")) ? "super_admin" : null };
    let data: unknown = { user, organizations: server.organizations, active_organization_id: organization || null };
    if (url === "auth/signup") data = { ...(data as object), token: "fresh", refreshToken: "fresh-refresh" };
    if (url === "auth/verify-email") server.verified = true;
    if (url === "organizations/join-requests" && method === "GET") data = { requests: server.joinRequests };
    if (url === "organizations/join-requests" && method === "POST") { server.joinRequests = [{ request_id: "r1", status: "pending", organization: { name: "Kora Studio" } }]; data = { request: server.joinRequests[0] }; }
    if (url === "organizations" && method === "POST") { server.organizations = [{ organization_id: "org-1", name: body.name }]; data = { organization: { organization_id: "org-1", name: body.name }, membership: { membership_id: "m-1", membership_role: "owner" } }; }
    if (url.endsWith("/products/hr/activate")) data = { roles: [{ role_id: "role-staff", role_key: "staff" }, { role_id: "role-admin", role_key: "super_admin" }] };
    return { config, data: { success: true, data }, status: 200, statusText: "OK", headers: {} };
  };
});
const show = () => render(<MemoryRouter initialEntries={["/get-started?product=hr"]}><QueryClientProvider client={new QueryClient()}><AuthProvider><OrganizationBoundary><Routes>
  <Route path="/get-started" element={<GetStarted />} /><Route path="/workspace" element={<h1>Workspace</h1>} /><Route path="/login" element={<h1>Sign in</h1>} />
</Routes></OrganizationBoundary></AuthProvider></QueryClientProvider></MemoryRouter>);
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

it("creates a business account, verifies email, creates an organization and turns on HR with the founder as administrator", async () => {
  show();
  await screen.findByRole("heading", { name: "Create your account" });
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Enter your first name");
  type("First name", "Ada"); type("Work email", "Ada@Example.test"); type("Password", "secret-pass"); type("Confirm password", "secret-pass");
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
  await screen.findByRole("heading", { name: "Check your email" });
  expect(server.calls.find((call) => call.url === "auth/signup")?.body).toMatchObject({ role: "account", email: "ada@example.test", first_name: "Ada" });
  expect(server.calls.find((call) => call.url === "auth/send-otp")?.body).toEqual({ email: "ada@example.test", purpose: "email_verification" });
  type("Verification code", "123456"); fireEvent.click(screen.getByRole("button", { name: "Verify email" }));
  await screen.findByRole("heading", { name: "Set up your organization" });
  type("Organization name", "Kora Studio");
  expect(screen.getByLabelText("Web address")).toHaveValue("kora-studio");
  fireEvent.click(screen.getByRole("button", { name: "Create organization" }));
  await screen.findByRole("heading", { name: "Turn on HR for Kora Studio" });
  fireEvent.click(screen.getByRole("button", { name: "Turn on HR" }));
  await screen.findByRole("heading", { name: "Workspace" });
  const assignment = server.calls.find((call) => call.method === "PUT");
  expect(assignment).toMatchObject({ url: "organizations/org-1/products/hr/assignments/m-1", body: { role_id: "role-admin" }, organization: "org-1" });
  expect(server.calls.findIndex((call) => call.url.endsWith("/activate"))).toBeLessThan(server.calls.indexOf(assignment!));
});

it("joins with a code as a pending request that grants nothing until approved", async () => {
  api.setToken("existing"); server.verified = true; show();
  await screen.findByRole("heading", { name: "Set up your organization" });
  fireEvent.click(screen.getByRole("radio", { name: "Join with a code" }));
  type("Join code", "abc");
  fireEvent.click(screen.getByRole("button", { name: "Request to join" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("10 letters and numbers");
  type("Join code", "abcde-12345");
  fireEvent.click(screen.getByRole("button", { name: "Request to join" }));
  expect(await screen.findByText("Waiting for approval")).toBeInTheDocument();
  expect(screen.getByText("Kora Studio")).toBeInTheDocument();
  expect(server.calls.find((call) => call.url === "organizations/join-requests" && call.method === "POST")?.body).toEqual({ code: "ABCDE-12345" });
  expect(server.calls.some((call) => call.url.includes("/products/"))).toBe(false);
});
