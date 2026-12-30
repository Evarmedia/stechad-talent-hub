import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import AdminWorkforce from "./Workforce";
const state = vi.hoisted(() => ({ user: { effective_permissions: ["approve_leave", "approve_expenses", "verify_receipts", "approve_invoices"] }, get: vi.fn(), put: vi.fn(), disputed: [] as unknown[] }));
vi.mock("../../../../hooks/useAuthContext", () => ({ useAuthContext: () => ({ user: state.user }) }));
vi.mock("@stechad/platform-client/apiService", () => ({ default: { get: state.get, put: state.put } }));
const row = (id: string, type: string, status: string) => ({ id, type, status, item: `${id} request`, owner: "Ada Obi" });
beforeEach(() => {
  vi.clearAllMocks(); state.put.mockResolvedValue({ success: true });
  state.disputed = []; state.get.mockImplementation(async (path: string) => path === "staff/approvals/disputed" ? { data: state.disputed } : { data: { approvalsQueue: [row("leave", "leave", "Pending"), row("claim", "expense", "Pending"), { ...row("receipt", "expense", "Approved – receipt verification"), receipt_name: "taxi.pdf" }, row("bare", "expense", "Approved – receipt verification"), row("new", "invoice", "Pending"), row("approved", "invoice", "Approved"), row("older", "invoice", "Accounts Approved")] } });
});
it("offers each request only what its step allows, with one approval for an invoice, and marks it paid", async () => {
  render(<MemoryRouter initialEntries={["/admin/workforce?tab=approvals"]}><AdminWorkforce /></MemoryRouter>);
  const buttons = (name: string) => within(screen.getByText(`${name} request`).closest("tr")!).getAllByRole("button").map((button) => button.textContent);
  await screen.findByText("leave request");
  expect(["leave", "claim", "receipt", "bare", "new", "approved", "older"].map(buttons)).toEqual([["Approve", "Reject"], ["Approve", "Reject"], ["Verify receipt"], ["Verify claim"], ["Approve", "Dispute"], ["Mark as paid", "Dispute"], ["Mark as paid"]]);
  expect(screen.queryByRole("tab", { name: "Zoho" })).not.toBeInTheDocument();
  fireEvent.click(within(screen.getByText("approved request").closest("tr")!).getByRole("button", { name: "Mark as paid" }));
  const dialog = await screen.findByRole("dialog", { name: "Mark as paid" });
  expect(dialog).toHaveTextContent("no money is sent");
  fireEvent.click(within(dialog).getByRole("button", { name: "Mark as paid" }));
  await waitFor(() => expect(state.put).toHaveBeenCalledWith("admin/workforce/approvals/invoice", "approved", { action: "paid", notes: "" }));
});
it("lists disputed invoices with the reason, and approves one again", async () => {
  state.disputed = [{ ...row("INV-7", "invoice", "Disputed"), actions: ["approved"], feedback: "Wrong amount", reviewed_by: "Bola Ade", reviewed_at: "2026-12-20T10:00:00Z" }];
  render(<MemoryRouter initialEntries={["/admin/workforce?tab=approvals"]}><AdminWorkforce /></MemoryRouter>);
  const line = (await screen.findByText("INV-7 request")).closest("tr")!;
  expect(line).toHaveTextContent("Ada Obi"); expect(line).toHaveTextContent("20 Dec 2026by Bola Ade"); expect(line).toHaveTextContent("Wrong amount");
  fireEvent.click(within(line).getByRole("button", { name: "Approve: Ada Obi, INV-7 request" }));
  state.disputed = []; const loads = () => state.get.mock.calls.filter(([path]) => path === "admin/workforce").length, before = loads();
  fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Approve" }));
  await waitFor(() => expect(state.put).toHaveBeenCalledWith("staff/approvals/invoice", "INV-7", { action: "approved", notes: "" }));
  expect(await screen.findByText("There are no disputed invoices.")).toBeInTheDocument(); expect(loads()).toBeGreaterThan(before); // it is back in the queue above
});
it("moves an invoice disputed in the queue to the disputed list without a reload of the page", async () => {
  render(<MemoryRouter initialEntries={["/admin/workforce?tab=approvals"]}><AdminWorkforce /></MemoryRouter>);
  await screen.findByText("There are no disputed invoices."); state.disputed = [{ ...row("INV-8", "invoice", "Disputed"), actions: ["approved"] }];
  fireEvent.click(within(screen.getByText("approved request").closest("tr")!).getByRole("button", { name: "Dispute" }));
  fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Dispute" }));
  expect(await screen.findByText("INV-8 request")).toBeInTheDocument(); expect(screen.getByText("No reason given")).toBeInTheDocument();
});
