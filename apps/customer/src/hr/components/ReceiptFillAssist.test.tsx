import type { InternalAxiosRequestConfig } from "axios";
import { expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import api from "@stechad/platform-client/apiService";
import ReceiptFillAssist from "./ReceiptFillAssist";
import { receiptPatch, type ReceiptReading } from "./receiptFill";

vi.mock("../../hooks/useAuthContext", () => ({ useAuthContext: () => ({ activeOrganizationId: "a" }) }));
const reply = (config: InternalAxiosRequestConfig, data: unknown, status = 200) => ({ config, status, statusText: "OK", headers: {}, data: status === 200 ? { success: true, data } : data });
const reading: ReceiptReading = { amount: 15000, currency: "NGN", expense_date: "2026-12-12", category: "Travel", description: "Uber trip to Lagos Airport.", duplicates: [] };
const serve = (ai: object, answers: Array<{ status: number; data: unknown }>) => {
  const sent: FormData[] = [];
  api.setToken("identity");
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const url = String(config.url).replace(/^\/+/, "");
    if (url === "organizations/a/ai") return reply(config, { enabled: true, included: true, platform_enabled: true, ...ai });
    expect(url).toBe("staff/expenses/ai/receipt"); sent.push(config.data as FormData);
    const answer = answers.shift()!;
    if (answer.status !== 200) throw Object.assign(new Error("Request failed"), { isAxiosError: true, config, response: reply(config, answer.data, answer.status) });
    return reply(config, answer.data);
  };
  return sent;
};
const receipt = new File(["fake"], "receipt.jpg", { type: "image/jpeg" });
const props = { categories: ["Travel", "Meals", "Other"], currencies: ["USD", "NGN"] };

it("reads the receipt, warns about a likely duplicate, and fills only when asked", async () => {
  const sent = serve({}, [{ status: 200, data: { ...reading, duplicates: [{ expense_claim_id: "c1", amount: 15000, currency: "NGN", expense_date: "2026-12-12", category: "Travel", status: "pending" }] } }]);
  const onUse = vi.fn();
  render(<ReceiptFillAssist receipt={receipt} {...props} onUse={onUse} />);
  fireEvent.click(await screen.findByRole("button", { name: "Fill from receipt" }));
  const dialog = await screen.findByRole("dialog");
  expect(await within(dialog).findByText("NGN 15,000.00")).toBeInTheDocument();
  expect(within(dialog).getByText("This may be a duplicate")).toBeInTheDocument();
  expect(within(dialog).getByText(/You already claimed NGN 15,000.00 on 12 Dec 2026 \(Travel, pending\)/)).toBeInTheDocument();
  expect(onUse).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole("button", { name: "Use these" }));
  expect(onUse).toHaveBeenCalledWith({ amount: "15000", currency: "NGN", expense_date: "2026-12-12", category: "Travel", description: "Uber trip to Lagos Airport." });
  expect(sent[0].get("receipt")).toBe(receipt);
  expect(JSON.parse(String(sent[0].get("options")))).toEqual({ categories: ["Travel", "Meals", "Other"] });
});

it("never fills an amount in a currency the form doesn't offer", () => {
  expect(receiptPatch({ ...reading, currency: "KES" }, props.currencies)).toEqual({ expense_date: "2026-12-12", category: "Travel", description: "Uber trip to Lagos Airport." });
  expect(receiptPatch({ ...reading, currency: null }, props.currencies)).not.toHaveProperty("amount");
});

it("needs a receipt first", async () => {
  serve({}, []);
  render(<ReceiptFillAssist receipt={null} {...props} onUse={() => {}} />);
  expect(await screen.findByRole("button", { name: "Fill from receipt" })).toBeDisabled();
  expect(screen.getByText("Choose a receipt first.")).toBeInTheDocument();
});

it("shows the server's message when AI is paused, and changes nothing", async () => {
  serve({}, [{ status: 503, data: { success: false, code: "AI_SPEND_CAP", message: "AI is paused until next month. Everything else works as usual." } }]);
  render(<ReceiptFillAssist receipt={receipt} {...props} onUse={() => {}} />);
  fireEvent.click(await screen.findByRole("button", { name: "Fill from receipt" }));
  expect(await screen.findByText(/AI is paused until next month/)).toBeInTheDocument();
  expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Use these" })).toBeDisabled();
});

it("is hidden when the organization turned AI off", async () => {
  serve({ enabled: false }, []);
  render(<ReceiptFillAssist receipt={receipt} {...props} onUse={() => {}} />);
  await new Promise(resolve => setTimeout(resolve, 50));
  expect(screen.queryByRole("button", { name: "Fill from receipt" })).not.toBeInTheDocument();
});
