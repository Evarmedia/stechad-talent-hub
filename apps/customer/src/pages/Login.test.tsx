import { beforeEach, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { InternalAxiosRequestConfig } from "axios";
import api from "@stechad/platform-client/apiService";
import { AuthProvider } from "../hooks/useAuthContext";
import Login from "./Login";

let sent: unknown[]; let organizations: unknown[];
beforeEach(() => {
  localStorage.clear(); sessionStorage.clear(); api.clearTokens(); api.setOrganization(null); sent = []; organizations = [{ organization_id: "o1", name: "Kora Studio" }];
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const body = JSON.parse(config.data || "{}");
    if (config.url?.endsWith("auth/login")) sent.push(body);
    if (body.password === "wrong-pass") throw Object.assign(new Error("Request failed"), { isAxiosError: true, config, response: { status: 401, data: { success: false, message: "Invalid credentials" } } });
    return { config, status: 200, statusText: "OK", headers: {}, data: { success: true, data: { token: "t", refreshToken: "r", user: { user_id: "u1", email: "ada@example.test", first_name: "Ada", last_name: "Obi", is_verified: true, role: null }, organizations, active_organization_id: null } } };
  };
});
const show = (entry: string | { pathname: string; state: unknown } = "/login") => render(<MemoryRouter initialEntries={[entry]}><QueryClientProvider client={new QueryClient()}><AuthProvider><Routes>
  <Route path="/login" element={<Login />} /><Route path="/workspace" element={<h1>Workspace</h1>} /><Route path="/organization/products" element={<h1>Products</h1>} /><Route path="/get-started" element={<h1>Get started</h1>} /><Route path="/accept-invite" element={<h1>Invitation</h1>} />
</Routes></AuthProvider></QueryClientProvider></MemoryRouter>);
const signIn = async (password = "secret-pass") => {
  fireEvent.change(await screen.findByLabelText("Email"), { target: { value: "Ada@Example.test " } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: password } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
};

it("shows each problem under its field, then signs in", async () => {
  show();
  fireEvent.click(await screen.findByRole("button", { name: "Sign in" }));
  expect(screen.getByLabelText("Email")).toHaveAccessibleDescription("Enter a valid email address");
  expect(screen.getByLabelText("Email")).toHaveFocus();
  expect(screen.getByLabelText("Password")).toHaveAccessibleDescription("Enter your password");
  expect(sent).toHaveLength(0);
  await signIn();
  expect(await screen.findByRole("heading", { name: "Workspace" })).toBeInTheDocument();
  expect(sent).toEqual([{ email: "ada@example.test", password: "secret-pass" }]);
});

it("keeps what was typed when the server refuses", async () => {
  show(); await signIn("wrong-pass");
  expect(await screen.findByRole("alert")).toHaveTextContent("Invalid credentials");
  expect(screen.getByLabelText("Email")).toHaveValue("Ada@Example.test");
});

it.each([
  ["the page that asked for sign-in", { pathname: "/login", state: { from: { pathname: "/accept-invite", search: "?token=x" } } }, 1, "Invitation"],
  ["products for HR", "/login?product=hr", 1, "Products"],
  ["setup for HR without an organization", "/login?product=hr", 0, "Get started"],
])("continues to %s", async (_name, entry, count, heading) => {
  organizations = organizations.slice(0, count); show(entry); await signIn();
  expect(await screen.findByRole("heading", { name: heading })).toBeInTheDocument();
});

it("links to sign-up, password recovery and talent", async () => {
  show();
  expect(await screen.findByRole("link", { name: "Create an account" })).toHaveAttribute("href", "/get-started?product=hr");
  expect(screen.getByRole("link", { name: "Forgot password?" })).toHaveAttribute("href", "/forgot-password");
  expect(screen.getByRole("link", { name: "Join as talent" })).toHaveAttribute("href", "/talent-signup");
  expect(screen.getByRole("complementary", { name: "What STECHAD HR covers" })).toBeInTheDocument();
});
