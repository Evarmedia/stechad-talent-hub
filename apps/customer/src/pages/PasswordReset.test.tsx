import { beforeEach, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { InternalAxiosRequestConfig } from "axios";
import api from "@stechad/platform-client/apiService";
import { AuthProvider } from "../hooks/useAuthContext";
import ForgotPassword from "./ForgotPassword";
import ResetPassword from "./ResetPassword";

let sent: { url: string; body: Record<string, string> }[];
beforeEach(() => {
  localStorage.clear(); sessionStorage.clear(); api.clearTokens(); sent = [];
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const body = JSON.parse(config.data || "{}"); sent.push({ url: String(config.url).replace(/^\//, ""), body });
    const refused = body.otp === "000000" ? "Invalid or expired OTP" : body.email === "nobody@example.test" ? "User not found with this email" : "";
    if (refused) throw Object.assign(new Error("Request failed"), { isAxiosError: true, config, response: { status: 400, data: { success: false, message: refused } } });
    return { config, status: 200, statusText: "OK", headers: {}, data: { success: true } };
  };
});
const show = (entry: string) => render(<MemoryRouter initialEntries={[entry]}><AuthProvider><Routes>
  <Route path="/forgot-password" element={<ForgotPassword />} /><Route path="/reset-password" element={<ResetPassword />} /><Route path="/login" element={<h1>Sign in page</h1>} />
</Routes></AuthProvider></MemoryRouter>);
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

it("sends a code, changes the password and returns to sign-in", async () => {
  show("/forgot-password");
  await screen.findByRole("heading", { name: "Reset your password" });
  press("Send code");
  expect(screen.getByLabelText("Email")).toHaveAccessibleDescription("Enter a valid email address");
  expect(screen.getByLabelText("Email")).toHaveFocus();
  type("Email", "Ada@Example.test"); press("Send code");
  await screen.findByRole("heading", { name: "Choose a new password" });
  expect(screen.getByText(/we sent to ada@example.test/)).toBeInTheDocument();
  press("Change password");
  expect(screen.getByLabelText("Verification code")).toHaveAccessibleDescription("Enter the 6-digit code from your email");
  expect(screen.getByLabelText("Verification code")).toHaveFocus();
  type("Verification code", "123456"); type("New password", "secret-pass"); type("Confirm new password", "other-pass"); press("Change password");
  expect(screen.getByLabelText("Confirm new password")).toHaveAccessibleDescription("Passwords do not match");
  expect(sent.map((call) => call.url)).toEqual(["auth/send-otp"]);
  type("Confirm new password", "secret-pass"); press("Change password");
  expect(await screen.findByRole("heading", { name: "Sign in page" })).toBeInTheDocument();
  expect(sent.map((call) => call.body)).toEqual([{ email: "ada@example.test", purpose: "password_reset" }, { email: "ada@example.test", otp: "123456", new_password: "secret-pass", confirm_password: "secret-pass" }]);
});

it("shows a refused code and goes back for a new one with the email filled in", async () => {
  show("/forgot-password");
  await screen.findByRole("heading", { name: "Reset your password" });
  type("Email", "ada@example.test"); press("Send code");
  await screen.findByRole("heading", { name: "Choose a new password" });
  type("Verification code", "000000"); type("New password", "secret-pass"); type("Confirm new password", "secret-pass"); press("Change password");
  expect(await screen.findByRole("alert")).toHaveTextContent("Invalid or expired OTP");
  fireEvent.click(screen.getByRole("link", { name: "Send a new code" }));
  expect(await screen.findByLabelText("Email")).toHaveValue("ada@example.test");
});

it("starts at the email step when opened without one", async () => {
  show("/reset-password");
  expect(await screen.findByRole("heading", { name: "Reset your password" })).toBeInTheDocument();
});

it("stays on the email step when the code can't be sent", async () => {
  show("/forgot-password");
  await screen.findByRole("heading", { name: "Reset your password" });
  type("Email", "nobody@example.test"); press("Send code");
  expect(await screen.findByRole("alert")).toHaveTextContent("User not found with this email");
});
