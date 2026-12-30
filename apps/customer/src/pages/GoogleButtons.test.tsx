import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { InternalAxiosRequestConfig } from "axios";
import api from "@stechad/platform-client/apiService";
import { AuthProvider } from "../hooks/useAuthContext";
import Login from "./Login";
import TalentSignup from "./TalentSignup";

const assign = vi.fn();
beforeEach(() => {
  sessionStorage.clear(); localStorage.clear(); assign.mockClear();
  vi.stubGlobal("location", { ...window.location, assign });
  // STECHAD's talent page is not published, so the talent sign-up form shows.
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => { throw Object.assign(new Error("Not found"), { config, response: { status: 404, data: {} } }); };
});
afterEach(() => vi.unstubAllGlobals());

it.each([
  ["Login makes a plain account", Login, "/google-auth/account"],
  ["Talent sign-up joins the talent pool", TalentSignup, "/google-auth"],
])("%s for a new Google user", async (_name, Page, returnTo) => {
  render(<MemoryRouter><QueryClientProvider client={new QueryClient()}><AuthProvider><Page /></AuthProvider></QueryClientProvider></MemoryRouter>);
  fireEvent.click(await screen.findByRole("button", { name: /Google/ }));
  await waitFor(() => expect(assign).toHaveBeenCalledOnce());
  expect(new URL(assign.mock.calls[0][0], "http://localhost").searchParams.get("return_to")).toBe(returnTo);
  expect(sessionStorage.getItem("stechad_google_destination")).toBe("/workspace");
  expect(screen.getByText(/By continuing with Google you agree to the/)).toBeInTheDocument();
});
