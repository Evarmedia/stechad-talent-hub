import { beforeEach, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { InternalAxiosRequestConfig } from "axios";
import api from "@stechad/platform-client/apiService";
import { AuthProvider } from "../hooks/useAuthContext";
import OrganizationBoundary from "../components/OrganizationBoundary";
import GetStarted from "./GetStarted";

// A small in-memory backend for the business sign-up journey.
let server: { trialUsed?: boolean; verified: boolean; failActivate?: boolean; organizations: { organization_id: string; name: string; membership_role?: string }[]; calls: { method: string; url: string; body: unknown; organization?: string }[]; joinRequests: { request_id: string; status: string; organization: { name: string } }[] };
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
    if (url === "billing/account") data = { trial_used: Boolean(server.trialUsed) };
    if (url === "public/billing/plans") data = { plans: [{ plan_id: planId, name: "HR Growth", trial_days: 14 }] };
    if (url === "organizations/join-requests" && method === "POST") { server.joinRequests = [{ request_id: "r1", status: "pending", organization: { name: "Kora Studio" } }]; data = { request: server.joinRequests[0] }; }
    if (url === "organizations" && method === "POST") { server.organizations = [{ organization_id: "org-1", name: body.name }]; data = { organization: { organization_id: "org-1", name: body.name }, membership: { membership_id: "m-1", membership_role: "owner" } }; }
    if (url.endsWith("/products/hr/activate") && server.failActivate) return Promise.reject(Object.assign(new Error("HR could not be turned on"), { response: { status: 500, data: { success: false, message: "HR could not be turned on" } }, isAxiosError: true, config }));
    if (url.endsWith("/products/hr/activate")) data = { roles: [{ role_id: "role-staff", role_key: "staff" }, { role_id: "role-admin", role_key: "super_admin" }] };
    return { config, data: { success: true, data }, status: 200, statusText: "OK", headers: {} };
  };
});
const show = (entry = "/get-started?product=hr") => render(<MemoryRouter initialEntries={[entry]}><QueryClientProvider client={new QueryClient()}><AuthProvider><OrganizationBoundary><Routes>
  <Route path="/get-started" element={<GetStarted />} /><Route path="/workspace" element={<h1>Workspace</h1>} /><Route path="/organization/billing" element={<BillingProbe />} /><Route path="/login" element={<h1>Sign in</h1>} />
</Routes></OrganizationBoundary></AuthProvider></QueryClientProvider></MemoryRouter>);
function BillingProbe() { const location = useLocation(); return <h1>Billing {location.search}</h1>; }
const planId = "0b9c1f4e-6a51-4d55-9b5b-0f3d6a2c7e11";
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

it("creates a business account, verifies email, creates an organization and turns on HR with the founder as administrator", async () => {
  show();
  await screen.findByRole("heading", { name: "Create your account" });
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Enter your first name");
  type("First name", "Ada"); type("Work email", "Ada@Example.test"); type("Password", "secret-pass"); type("Confirm password", "secret-pass");
  fireEvent.click(screen.getByRole("button", { name: "Show password" }));
  expect(screen.getByLabelText("Password")).toHaveAttribute("type", "text");
  for (const link of screen.getAllByRole("link", { name: "Terms and Conditions" })) expect(link).toHaveAttribute("href", "/terms");
  for (const link of screen.getAllByRole("link", { name: "Privacy Policy" })) { expect(link).toHaveAttribute("href", "/privacy"); expect(link).toHaveAttribute("target", "_blank"); }
  const agreement = screen.getByRole("checkbox", { name: /I agree to the Terms and Conditions and Privacy Policy/ });
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
  expect(await screen.findByText("Tick the box to agree to the Terms and Conditions and Privacy Policy.")).toBeInTheDocument();
  expect(agreement).toHaveFocus();
  expect(server.calls.some((call) => call.url === "auth/signup")).toBe(false);
  fireEvent.click(agreement);
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
  await screen.findByRole("heading", { name: "Check your email" });
  expect(server.calls.find((call) => call.url === "auth/signup")?.body).toMatchObject({ role: "account", email: "ada@example.test", first_name: "Ada", accept_terms: true, terms_version: 1 });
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

// Records every page heading shown, so a heading that only flashes is still caught.
const headingsSeen = () => {
  const seen: string[] = [];
  const observer = new MutationObserver(() => document.querySelectorAll("h1").forEach((h) => seen.push(h.textContent || "")));
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  return { seen, stop: () => observer.disconnect() };
};
const createOrganization = async (name: string) => {
  await screen.findByRole("heading", { name: "Set up your organization" });
  type("Organization name", name);
  fireEvent.click(screen.getByRole("button", { name: "Create organization" }));
  await screen.findByRole("heading", { name: `Turn on HR for ${name}` });
};
const organizationsCreated = () => server.calls.filter((call) => call.url === "organizations" && call.method === "POST").length;

it("does not show the organization form again after choosing Not now", async () => {
  api.setToken("existing"); server.verified = true; show();
  await createOrganization("Kora Studio");
  const watch = headingsSeen();
  fireEvent.click(screen.getByRole("button", { name: "Not now" }));
  await screen.findByRole("heading", { name: "Workspace" });
  watch.stop();
  expect(watch.seen).not.toContain("Set up your organization");
  expect(sessionStorage.getItem("stechad_get_started")).toBeNull();
});

it("keeps the Turn on HR step and its error when activation fails", async () => {
  api.setToken("existing"); server.verified = true; server.failActivate = true; show();
  await createOrganization("Kora Studio");
  const watch = headingsSeen();
  fireEvent.click(screen.getByRole("button", { name: "Turn on HR" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("HR could not be turned on");
  watch.stop();
  expect(screen.getByRole("heading", { name: "Turn on HR for Kora Studio" })).toBeInTheDocument();
  expect(watch.seen).not.toContain("Set up your organization");
  expect(organizationsCreated()).toBe(1);
});

it("resumes at Turn on HR after the page reloads", async () => {
  api.setToken("existing"); server.verified = true;
  const first = show();
  await createOrganization("Kora Studio");
  first.unmount();
  show();
  expect(await screen.findByRole("heading", { name: "Turn on HR for Kora Studio" })).toBeInTheDocument();
});

it("asks before creating another organization for someone who already has one", async () => {
  api.setToken("existing"); server.verified = true; server.organizations = [{ organization_id: "org-0", name: "Blaab", membership_role: "owner" }]; show();
  await screen.findByRole("heading", { name: "Set up your organization" });
  expect(screen.getByText(/You already belong to Blaab/)).toBeInTheDocument();
  expect(screen.queryByLabelText("Organization name")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Add another organization" }));
  expect(screen.getByLabelText("Organization name")).toBeInTheDocument();
});

it("opens straight on the organization form when sent from inside the app", async () => {
  api.setToken("existing"); server.verified = true; server.organizations = [{ organization_id: "org-0", name: "Blaab", membership_role: "owner" }];
  show("/get-started?product=hr&add=1");
  expect(await screen.findByLabelText("Organization name")).toBeInTheDocument();
  expect(screen.getByRole("radio", { name: "Join with a code" })).toBeInTheDocument();
});

it("says before checkout when this person has already used their free trial", async () => {
  api.setToken("existing"); server.verified = true; server.trialUsed = true; server.organizations = [{ organization_id: "org-0", name: "Blaab", membership_role: "owner" }];
  show(`/get-started?product=hr&plan=${planId}&seats=6`);
  expect(await screen.findByText(/You've already used your free trial, so this plan starts paid\./)).toBeInTheDocument();
  expect(screen.queryByText(/Plans with a free trial let you start it there/)).not.toBeInTheDocument();
  expect(server.calls.find((call) => call.url === "billing/account")?.method).toBe("GET");
});

it("carries a plan chosen on the pricing page through sign-up and ends on its checkout", async () => {
  show(`/get-started?product=hr&plan=${planId}&seats=8`);
  await screen.findByRole("heading", { name: "Create your account" });
  expect(screen.getByText(/8 people\./)).toBeInTheDocument();
  type("First name", "Ada"); type("Work email", "ada@example.test"); type("Password", "secret-pass"); type("Confirm password", "secret-pass");
  fireEvent.click(screen.getByRole("checkbox", { name: /I agree to the Terms/ }));
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
  await screen.findByRole("heading", { name: "Check your email" });
  type("Verification code", "123456"); fireEvent.click(screen.getByRole("button", { name: "Verify email" }));
  await screen.findByRole("heading", { name: "Set up your organization" });
  type("Organization name", "Kora Studio"); fireEvent.click(screen.getByRole("button", { name: "Create organization" }));
  fireEvent.click(await screen.findByRole("button", { name: "Turn on HR and continue to checkout" }));
  expect(await screen.findByRole("heading", { name: `Billing ?organization=org-1&plan=${planId}&seats=8` })).toBeInTheDocument();
  expect(sessionStorage.getItem("stechad_get_started_plan")).toBeNull();
});

it("lets someone who already has organizations pick which one to buy the plan for", async () => {
  api.setToken("existing"); server.verified = true;
  server.organizations = [{ organization_id: "org-a", name: "Alpha" }, { organization_id: "org-b", name: "Beta" }];
  show(`/get-started?product=hr&plan=${planId}&seats=6`);
  // With several organizations and none active, the app asks for one first.
  if (await screen.findByRole("heading", { name: /Choose an organization|Set up your organization/ }).then((h) => h.textContent === "Choose an organization")) fireEvent.click(screen.getByRole("button", { name: /Alpha/ }));
  await screen.findByText("Buy this plan for");
  fireEvent.click(screen.getByRole("button", { name: /Beta/ }));
  expect(await screen.findByRole("heading", { name: `Billing ?organization=org-b&plan=${planId}&seats=6` })).toBeInTheDocument();
  expect(server.calls.some((call) => call.url.includes("/products/"))).toBe(false);
});
