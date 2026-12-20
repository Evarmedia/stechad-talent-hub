import { beforeEach, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { InternalAxiosRequestConfig } from "axios";
import api from "@stechad/platform-client/apiService";
import { AuthProvider } from "../hooks/useAuthContext";
import TalentSignup from "./TalentSignup";
import { TERMS_VERSION } from "../lib/terms";

let signups: Record<string, unknown>[];
let stechadPublished = false;
beforeEach(() => {
  sessionStorage.clear(); localStorage.clear(); signups = []; stechadPublished = false;
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    if (config.url?.includes("public/talent-pages/stechad")) {
      if (!stechadPublished) throw Object.assign(new Error("Not found"), { config, response: { status: 404, data: { code: "TALENT_PAGE_NOT_FOUND" } } });
      return { config, data: { success: true, data: {} }, status: 200, statusText: "OK", headers: {} };
    }
    if (config.url?.endsWith("auth/signup")) signups.push(JSON.parse(config.data));
    const data = { token: "fresh", refreshToken: "fresh-refresh", user: { user_id: "t1", email: "tal@example.test", first_name: "Tal", role: "talent" }, organizations: [] };
    return { config, data: { success: true, data }, status: 200, statusText: "OK", headers: {} };
  };
});
const show = (path = "/talent-signup") => render(<MemoryRouter initialEntries={[path]}><QueryClientProvider client={new QueryClient()}><AuthProvider><Routes><Route path="/talent-signup" element={<TalentSignup />} /><Route path="/onboarding" element={<h1>Onboarding</h1>} /><Route path="/talent/stechad" element={<h1>STECHAD talent page</h1>} /></Routes></AuthProvider></QueryClientProvider></MemoryRouter>);
const type = (placeholder: string, value: string) => fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });

it("asks talent to agree to the Terms and Privacy Policy before creating the account", async () => {
  show();
  await screen.findByPlaceholderText("First Name");
  expect(screen.queryByPlaceholderText(/Referral/)).not.toBeInTheDocument();
  type("First Name", "Tal"); type("Last Name", "Ent"); type("Email Address", "tal@example.test"); type("Password", "secret-pass"); type("Confirm Password", "secret-pass");
  expect(screen.getByText(/By continuing with Google you agree to the/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Show confirmation password" }));
  expect(screen.getByPlaceholderText("Confirm Password")).toHaveAttribute("type", "text");
  fireEvent.click(screen.getByRole("button", { name: "Sign Up" }));
  expect(await screen.findByText("Tick the box to agree to the Terms and Conditions and Privacy Policy.")).toBeInTheDocument();
  expect(signups).toHaveLength(0);
  fireEvent.click(screen.getByRole("checkbox", { name: /I agree to the Terms and Conditions and Privacy Policy/ }));
  fireEvent.click(screen.getByRole("button", { name: "Sign Up" }));
  await screen.findByRole("heading", { name: "Onboarding" });
  expect(signups[0]).toMatchObject({ role: "talent", email: "tal@example.test", accept_terms: true, terms_version: TERMS_VERSION });
  expect(signups[0]).not.toHaveProperty("referral_code");
});

it("sends talent to STECHAD's own talent page once it is published, old referral links included", async () => {
  stechadPublished = true;
  const { unmount } = show();
  expect(await screen.findByRole("heading", { name: "STECHAD talent page" })).toBeInTheDocument();
  unmount();
  show("/talent-signup?referral=ABC123");
  expect(await screen.findByRole("heading", { name: "STECHAD talent page" })).toBeInTheDocument();
});
