import { beforeEach, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { InternalAxiosRequestConfig } from "axios";
import api from "@stechad/platform-client/apiService";
import { AuthProvider } from "../hooks/useAuthContext";
import OrganizationBoundary from "../components/OrganizationBoundary";
import GetStarted from "./GetStarted";
import { TERMS_VERSION } from "../lib/terms";

// A small in-memory backend for the business sign-up journey.
let server: { trialUsed?: boolean; trialStarts?: boolean; failSetup?: number; pending?: string | null; verified: boolean; organizations: { organization_id: string; name: string; membership_role?: string }[]; calls: { method: string; url: string; body: unknown; organization?: string }[]; joinRequests: { request_id: string; status: string; organization: { name: string } }[] };
beforeEach(() => {
  localStorage.clear(); sessionStorage.clear(); api.clearTokens(); api.setOrganization(null);
  server = { verified: false, organizations: [], calls: [], joinRequests: [] };
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const url = String(config.url).replace(/^.*\/api\//, "").replace(/^\/+/, "");
    const method = String(config.method).toUpperCase();
    const body = config.data ? JSON.parse(config.data) : undefined;
    const organization = config.headers["X-Organization-Id"] as string | undefined;
    server.calls.push({ method, url, body, organization });
    if (url === "auth/signup") server.pending = body.company_name || null;
    const user = { user_id: "founder", email: "ada@example.test", first_name: "Ada", is_verified: server.verified, pending_organization_name: server.pending ?? null, role: null };
    let data: unknown = { user, organizations: server.organizations, active_organization_id: organization || null };
    if (url === "auth/signup") data = { ...(data as object), token: "fresh", refreshToken: "fresh-refresh" };
    if (url === "auth/verify-email") server.verified = true;
    if (url === "organizations/join-requests" && method === "GET") data = { requests: server.joinRequests };
    if (url === "billing/account") data = { trial_used: Boolean(server.trialUsed) };
    if (url === "public/billing/plans") data = { plans: [{ plan_id: planId, name: "HR Growth", trial_days: 14 }] };
    if (url === "organizations/join-requests" && method === "POST") { server.joinRequests = [{ request_id: "r1", status: "pending", organization: { name: "Kora Studio" } }]; data = { request: server.joinRequests[0] }; }
    if (url === "organizations/setup" && server.failSetup) { server.failSetup -= 1; return Promise.reject(Object.assign(new Error("Setup failed"), { response: { status: 500, data: { success: false, message: "Organization request failed. Try again." } }, isAxiosError: true, config })); }
    if (url === "organizations/setup") { server.pending = null; server.organizations = [...server.organizations, { organization_id: "org-1", name: body.name }]; data = { organization: { organization_id: "org-1", name: body.name }, membership_id: "m-1", trial_started: Boolean(server.trialStarts) }; }
    return { config, data: { success: true, data }, status: 200, statusText: "OK", headers: {} };
  };
});
const show = (entry = "/get-started?product=hr") => render(<MemoryRouter initialEntries={[entry]}><QueryClientProvider client={new QueryClient()}><AuthProvider><OrganizationBoundary><Routes>
  <Route path="/get-started" element={<GetStarted />} /><Route path="/workspace" element={<h1>Workspace</h1>} /><Route path="/organization/billing" element={<BillingProbe />} /><Route path="/login" element={<h1>Sign in</h1>} />
</Routes></OrganizationBoundary></AuthProvider></QueryClientProvider></MemoryRouter>);
function BillingProbe() { const location = useLocation(); return <h1>Billing {location.search}</h1>; }
const planId = "0b9c1f4e-6a51-4d55-9b5b-0f3d6a2c7e11";
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

const setupCalls = () => server.calls.filter((call) => call.url === "organizations/setup");
// Records every page heading shown, so a heading that only flashes is still caught.
const headingsSeen = () => {
  const seen: string[] = [];
  const observer = new MutationObserver(() => document.querySelectorAll("h1").forEach((h) => seen.push(h.textContent || "")));
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  return { seen, stop: () => observer.disconnect() };
};
const fillAccount = () => { type("First name", "Ada"); type("Work email", "Ada@Example.test"); type("Company name", "  Kora Studio "); type("Password", "secret-pass"); };

it("creates a business account with its company, verifies email and lands in the new organization's workspace", async () => {
  show();
  await screen.findByRole("heading", { name: "Set up HR for your company" });
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
  // Every problem shows under its own field, and the first one gets the focus.
  expect(screen.getByLabelText("First name")).toHaveAccessibleDescription("Enter your first name");
  expect(screen.getByLabelText("First name")).toHaveFocus();
  expect(screen.getByLabelText("Work email")).toHaveAccessibleDescription("Enter a valid email address");
  expect(screen.getByLabelText("Company name")).toHaveAccessibleDescription("Enter your company name");
  expect(screen.getByLabelText("Password")).toHaveAccessibleDescription("Password must be at least 6 characters long");
  type("First name", "Ada"); type("Work email", "Ada@Example.test"); type("Password", "secret-pass");
  expect(screen.getByLabelText("First name")).not.toHaveAttribute("aria-invalid");
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
  expect(screen.getByLabelText("Company name")).toHaveFocus();
  type("Company name", "  Kora Studio ");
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
  expect(screen.getByText("Confirm your email").closest("li")).toHaveAttribute("aria-current", "step");
  expect(server.calls.find((call) => call.url === "auth/signup")?.body).toMatchObject({ role: "account", email: "ada@example.test", first_name: "Ada", company_name: "Kora Studio", password: "secret-pass", confirm_password: "secret-pass", accept_terms: true, terms_version: TERMS_VERSION });
  expect(server.calls.find((call) => call.url === "auth/send-otp")?.body).toEqual({ email: "ada@example.test", purpose: "email_verification" });
  expect(setupCalls()).toHaveLength(0);
  const watch = headingsSeen();
  type("Verification code", "123456"); fireEvent.click(screen.getByRole("button", { name: "Verify email" }));
  await screen.findByRole("heading", { name: "Workspace" });
  watch.stop();
  expect(setupCalls().map((call) => call.body)).toEqual([{ name: "Kora Studio" }]);
  expect(watch.seen.filter((heading) => /organization|company/i.test(heading))).toEqual([]);
  expect(server.calls.some((call) => call.url.includes("/products/"))).toBe(false);
});

it("asks a verified account with no organization for its company name, then sets it up", async () => {
  api.setToken("existing"); server.verified = true; show();
  await screen.findByRole("heading", { name: "What's your company called?" });
  fireEvent.click(screen.getByRole("button", { name: "Create organization" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Enter your company name");
  type("Company name", "Kora Studio"); fireEvent.click(screen.getByRole("button", { name: "Create organization" }));
  await screen.findByRole("heading", { name: "Workspace" });
  expect(setupCalls().map((call) => call.body)).toEqual([{ name: "Kora Studio" }]);
});

it("lets the person fix the company name when automatic setup fails", async () => {
  api.setToken("existing"); server.verified = true; server.pending = "Kora Studio"; server.failSetup = 1; show();
  await screen.findByRole("heading", { name: "Finish setting up your organization" });
  expect(screen.getByRole("alert")).toHaveTextContent("Organization request failed");
  expect(screen.getByLabelText("Company name")).toHaveValue("Kora Studio");
  type("Company name", "Kora Studio Ltd"); fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await screen.findByRole("heading", { name: "Workspace" });
  expect(setupCalls().map((call) => call.body)).toEqual([{ name: "Kora Studio" }, { name: "Kora Studio Ltd" }]);
});

it("joins with a code as a pending request that grants nothing until approved", async () => {
  api.setToken("existing"); server.verified = true; show();
  await screen.findByRole("heading", { name: "What's your company called?" });
  fireEvent.click(screen.getByRole("button", { name: "Join with a code" }));
  await screen.findByRole("heading", { name: "Set up your organization" });
  expect(screen.getByRole("radio", { name: "Join with a code" })).toHaveAttribute("aria-checked", "true");
  expect(screen.getByText("One place for your team.")).toBeInTheDocument(); // the setup steps promise an administrator role, which joining doesn't give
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

it("asks before creating another organization for someone who already has one", async () => {
  api.setToken("existing"); server.verified = true; server.organizations = [{ organization_id: "org-0", name: "Blaab", membership_role: "owner" }]; show();
  await screen.findByRole("heading", { name: "Set up your organization" });
  expect(screen.getByText(/You already belong to Blaab/)).toBeInTheDocument();
  expect(screen.queryByLabelText("Organization name")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Add another organization" }));
  type("Organization name", "Ünïcode Çafé");
  expect(screen.getByLabelText("Web address")).toHaveValue("unicode-cafe");
  fireEvent.click(screen.getByRole("button", { name: "Create organization" }));
  await screen.findByRole("heading", { name: "Workspace" });
  expect(setupCalls().map((call) => call.body)).toEqual([{ name: "Ünïcode Çafé", slug: "unicode-cafe" }]);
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
  expect(screen.queryByText(/free trial starts as soon as/)).not.toBeInTheDocument();
  expect(server.calls.find((call) => call.url === "billing/account")?.method).toBe("GET");
});

it("carries a plan chosen on the pricing page through sign-up and ends on its checkout when no trial starts", async () => {
  show(`/get-started?product=hr&plan=${planId}&seats=8`);
  await screen.findByRole("heading", { name: "Set up HR for your company" });
  expect(screen.getByText(/8 people\./)).toBeInTheDocument();
  expect(await screen.findByText("Your 14-day free trial starts as soon as your organization is set up. No payment needed now.")).toBeInTheDocument();
  fillAccount();
  fireEvent.click(screen.getByRole("checkbox", { name: /I agree to the Terms/ }));
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
  await screen.findByRole("heading", { name: "Check your email" });
  type("Verification code", "123456"); fireEvent.click(screen.getByRole("button", { name: "Verify email" }));
  expect(await screen.findByRole("heading", { name: `Billing ?organization=org-1&plan=${planId}&seats=8` })).toBeInTheDocument();
  expect(setupCalls().map((call) => call.body)).toEqual([{ name: "Kora Studio", plan_id: planId, seats: 8 }]);
  expect(sessionStorage.getItem("stechad_get_started_plan")).toBeNull();
});

it("goes straight to the workspace when the chosen plan's free trial started", async () => {
  api.setToken("existing"); server.verified = true; server.pending = "Kora Studio"; server.trialStarts = true;
  show(`/get-started?product=hr&plan=${planId}&seats=8`);
  await screen.findByRole("heading", { name: "Workspace" });
  expect(setupCalls().map((call) => call.body)).toEqual([{ name: "Kora Studio", plan_id: planId, seats: 8 }]);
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
