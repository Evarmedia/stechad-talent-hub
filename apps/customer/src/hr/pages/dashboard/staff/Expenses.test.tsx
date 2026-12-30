import type { InternalAxiosRequestConfig } from "axios";
import { expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import api from "@stechad/platform-client/apiService";
import Expenses from "./Expenses";

vi.mock("../../../../hooks/useAuthContext", () => { const user = { effective_permissions: ["submit_expenses"] }; return { useAuthContext: () => ({ user, activeOrganizationId: "a" }) }; });

it("submits a claim with or without a receipt", async () => {
  const sent: FormData[] = [];
  api.setToken("identity");
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    if (config.method === "post") sent.push(config.data as FormData);
    return { config, status: 200, statusText: "OK", headers: {}, data: { success: true, data: [] } };
  };
  render(<Expenses />);
  const file = await screen.findByLabelText(/^Receipt \(optional/);
  expect(file).not.toBeRequired();
  fireEvent.change(screen.getByPlaceholderText("Amount"), { target: { value: "12.5" } });
  fireEvent.click(screen.getByRole("button", { name: "Submit claim" }));
  await waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0].get("amount")).toBe("12.5");
  expect(sent[0].has("receipt")).toBe(false);

  const receipt = new File(["fake"], "receipt.jpg", { type: "image/jpeg" });
  fireEvent.change(await screen.findByLabelText(/^Receipt \(optional/), { target: { files: [receipt] } });
  fireEvent.change(screen.getByPlaceholderText("Amount"), { target: { value: "20" } });
  fireEvent.click(screen.getByRole("button", { name: "Submit claim" }));
  await waitFor(() => expect(sent).toHaveLength(2));
  expect(sent[1].get("receipt")).toBe(receipt);
});
