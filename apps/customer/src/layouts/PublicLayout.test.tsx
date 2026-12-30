import { beforeEach, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { InternalAxiosRequestConfig } from "axios";
import api from "@stechad/platform-client/apiService";
import { AuthProvider } from "../hooks/useAuthContext";
import PublicLayout from "./PublicLayout";

beforeEach(() => {
  localStorage.clear(); sessionStorage.clear(); api.clearTokens(); api.setOrganization(null);
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => ({ config, status: 200, statusText: "OK", headers: {}, data: { success: true, data: { user: { user_id: "u1", email: "ada@example.test", is_verified: true, role: null }, organizations: [], active_organization_id: null } } });
});
const show = () => render(<MemoryRouter initialEntries={["/get-started"]}><AuthProvider><Routes><Route element={<PublicLayout />}><Route path="/get-started" element={<p>Page</p>} /></Route></Routes></AuthProvider></MemoryRouter>);

it("offers the way back into the app and sign-out when signed in", async () => {
  api.setToken("session"); show();
  expect(await screen.findByRole("link", { name: "Go to workspace" })).toHaveAttribute("href", "/workspace");
  expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
});

it("offers sign-up and sign-in when signed out", async () => {
  show();
  expect(await screen.findByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
  expect(screen.getByRole("link", { name: "Join as talent" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Go to workspace" })).not.toBeInTheDocument();
});
