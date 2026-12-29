import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import AdminWorkforce from "./Workforce";
const state = vi.hoisted(() => ({ user: { effective_permissions: ["approve_leave", "approve_expenses", "verify_receipts", "approve_invoices"] }, get: vi.fn(), put: vi.fn() }));
vi.mock("../../../../hooks/useAuthContext", () => ({ useAuthContext: () => ({ user: state.user }) }));
vi.mock("@stechad/platform-client/apiService", () => ({ default: { get: state.get, put: state.put } }));
const row = (id: string, type: string, status: string) => ({ id, type, status, item: `${id} request`, owner: "Ada Obi" });
beforeEach(() => {
  vi.clearAllMocks(); state.put.mockResolvedValue({ success: true });
  state.get.mockResolvedValue({ data: { approvalsQueue: [row("leave", "leave", "Pending"), row("claim", "expense", "Pending"), row("receipt", "expense", "Approved – receipt verification"), row("new", "invoice", "Pending"), row("approved", "invoice", "Approved"), row("older", "invoice", "Accounts Approved")] } });
});
it("offers each request only what its step allows, with one approval for an invoice, and marks it paid", async () => {
  render(<MemoryRouter initialEntries={["/admin/workforce?tab=approvals"]}><AdminWorkforce /></MemoryRouter>);
  const buttons = (name: string) => within(screen.getByText(`${name} request`).closest("tr")!).getAllByRole("button").map((button) => button.textContent);
  await screen.findByText("leave request");
  expect(["leave", "claim", "receipt", "new", "approved", "older"].map(buttons)).toEqual([["Approve", "Reject"], ["Approve", "Reject"], ["Verify receipt"], ["Approve", "Dispute"], ["Mark as paid", "Dispute"], ["Mark as paid"]]);
  expect(screen.queryByRole("tab", { name: "Zoho" })).not.toBeInTheDocument();
  fireEvent.click(within(screen.getByText("approved request").closest("tr")!).getByRole("button", { name: "Mark as paid" }));
  const dialog = await screen.findByRole("dialog", { name: "Mark as paid" });
  expect(dialog).toHaveTextContent("no money is sent");
  fireEvent.click(within(dialog).getByRole("button", { name: "Mark as paid" }));
  await waitFor(() => expect(state.put).toHaveBeenCalledWith("admin/workforce/approvals/invoice", "approved", { action: "paid", notes: "" }));
});
