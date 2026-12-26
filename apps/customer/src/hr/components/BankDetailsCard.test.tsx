import { beforeEach, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import api from "@stechad/platform-client/apiService";
import { PayrollContext, type PayrollStatus } from "../hooks/usePayroll";
import BankDetailsCard from "./BankDetailsCard";

const active = { bank_code: "044", bank_name: "Access Bank", account_number: "0123456789", account_name: "ADA OBI", requested_at: "2026-11-02T09:00:00Z" };
const pending = { bank_code: "058", bank_name: "GTBank", account_number: "9876543210", account_name: "ADA N OBI", requested_at: "2026-12-20T09:00:00Z" };
let calls: { url: string; method: string; body: Record<string, unknown> }[], details: Record<string, unknown>, lookup: () => unknown;
beforeEach(() => {
  api.setToken("payee"); api.setOrganization("a");
  calls = []; details = { active: null, pending: null }; lookup = () => ({ account_name: "ADA OBI" });
  api.api.defaults.adapter = async config => {
    const url = (config.url || "").replace(/^\/+/, ""), method = config.method || "get", body = config.data ? JSON.parse(config.data) : {};
    calls.push({ url, method, body });
    const data = url === "payroll/banks" ? [{ code: "044", name: "Access Bank" }, { code: "058", name: "GTBank" }] : url === "payroll/bank-lookup" ? lookup() : method === "put" ? { active: details.active || active, pending: details.active ? pending : null } : details;
    if ((data as { code?: string }).code) throw { config, response: { status: 422, data } };
    return { config, data: { success: true, data }, status: 200, statusText: "OK", headers: {} };
  };
});
const show = (change: Partial<PayrollStatus> = {}) => render(<PayrollContext.Provider value={{ data: { enabled: true, included: true, can_prepare: false, can_approve: false, is_payee: true, wallet: null, ...change }, loading: false, error: "", reload: () => {} }}><BankDetailsCard /></PayrollContext.Provider>);
const fill = async (bank: string, number: string) => {
  await screen.findByRole("option", { name: "GTBank" });
  fireEvent.change(screen.getByLabelText("Bank"), { target: { value: bank } });
  fireEvent.change(screen.getByLabelText("Account number"), { target: { value: number } });
};

it("is hidden, with no request, for someone payroll doesn't pay", () => {
  const { container } = show({ is_payee: false });
  expect(container).toBeEmptyDOMElement(); expect(calls).toEqual([]);
});
it.each([{ enabled: false }, { included: false }])("asks nobody for bank details when the status is %o", async (change) => {
  const { container } = show(change);
  expect(container).toBeEmptyDOMElement();
  await waitFor(() => expect(calls).toEqual([expect.objectContaining({ url: "payroll/me/bank-account", method: "get" })]));
  await new Promise(resolve => setTimeout(resolve)); expect(container).toBeEmptyDOMElement();
});
it("still shows a saved account and a waiting change while payroll is off, but changes neither", async () => {
  details = { active, pending };
  show({ enabled: false });
  expect(await screen.findByText("0123456789")).toBeInTheDocument(); expect(screen.getByText("9876543210")).toBeInTheDocument();
  expect(screen.getByText("Payroll is off, so you can't change this now.")).toBeInTheDocument();
  expect(screen.queryByText(/A new request replaces/)).not.toBeInTheDocument();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
it("still lets someone change a saved account when payroll has left the plan", async () => {
  details = { active, pending: null };
  show({ included: false });
  fireEvent.click(await screen.findByRole("button", { name: "Change bank details" }));
  expect(await screen.findByRole("option", { name: "GTBank" })).toBeInTheDocument();
});
it("finds the account name after ten digits, then saves the first account", async () => {
  show();
  await fill("044", "01234 5678a");
  // The first form is just part of the profile page, so it must not take focus when the page opens.
  expect(document.body).toHaveFocus();
  expect(screen.getByLabelText("Account number")).toHaveValue("012345678");
  expect(screen.getByRole("button", { name: "Save bank details" })).toBeDisabled();
  await fill("044", "01234567899");
  expect(await screen.findByText("ADA OBI")).toBeInTheDocument();
  expect(calls.filter(call => call.url === "payroll/bank-lookup").map(call => call.body)).toEqual([{ bank_code: "044", account_number: "0123456789" }]);
  fireEvent.click(screen.getByRole("button", { name: "Save bank details" }));
  expect(await screen.findByText("Your pay goes to")).toBeInTheDocument();
  expect(calls.at(-1)).toMatchObject({ url: "payroll/me/bank-account", method: "put", body: { bank_code: "044", account_number: "0123456789" } });
  expect(screen.queryByLabelText("Account number")).not.toBeInTheDocument();
});
it("shows a change as waiting while the current account is still paid", async () => {
  details = { active, pending: null };
  show();
  const change = async () => fireEvent.click(await screen.findByRole("button", { name: "Change bank details" }));
  await change(); expect(screen.getByLabelText("Bank")).toHaveFocus();
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.getByRole("button", { name: "Change bank details" })).toHaveFocus();
  await change(); await fill("058", "9876543210");
  await screen.findByText(/your current account is paid until then/);
  fireEvent.click(screen.getByRole("button", { name: "Send for approval" }));
  expect(await screen.findByText("Waiting for HR to approve")).toBeInTheDocument();
  expect(screen.getByText("Paid now")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Ask for a different account" })).toHaveFocus();
  expect(screen.getByText("0123456789")).toBeInTheDocument(); expect(screen.getByText("9876543210")).toBeInTheDocument();
});
it("says when no account is found, lets the person check again and never saves an unnamed account", async () => {
  lookup = () => ({ code: "PAYROLL_ACCOUNT_NOT_FOUND", message: "No account with this number at that bank." });
  show(); await fill("044", "0123456789");
  expect(await screen.findByText(/No account with this number/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Save bank details" })).toBeDisabled();
  lookup = () => ({ account_name: "ADA OBI" });
  fireEvent.click(screen.getByRole("button", { name: "Check again" }));
  expect(await screen.findByText("ADA OBI")).toBeInTheDocument();
  // Another bank makes the found name wrong at once.
  fireEvent.change(screen.getByLabelText("Bank"), { target: { value: "058" } });
  await waitFor(() => expect(screen.queryByText("ADA OBI")).not.toBeInTheDocument());
  expect(screen.getByRole("button", { name: "Save bank details" })).toBeDisabled();
});
