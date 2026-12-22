import { expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import Notifications from "./Notifications";
const state = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@stechad/platform-client/apiService", () => ({ default: { get: state.get, post: state.post } }));
vi.mock("../../../../hooks/useAuthContext", () => ({ useAuthContext: () => ({ activeOrganizationId: "a" }) }));
it("previews all notification recipients using platform totals rather than the restricted directory", async () => {
  state.get.mockResolvedValue({ data: { statistics: { totalUsers: 9 } } });
  render(<Notifications />);
  fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Announcement" } });
  fireEvent.change(screen.getByLabelText("Message"), { target: { value: "For every role" } });
  await waitFor(() => expect(screen.getByRole("button", { name: "Preview notification" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "Preview notification" }));
  expect(await screen.findByRole("heading", { name: "Send to 9 users?" })).toBeInTheDocument();
  expect(state.get).toHaveBeenCalledWith("admin/dashboard", {});
  expect(state.get.mock.calls.some(([path]) => path === "admin/users")).toBe(false);
});

it("fills the title and message from an AI draft, keeping the chosen type", async () => {
  state.get.mockImplementation(async (path: string) => path === "organizations/a/ai" ? { data: { included: true, enabled: true, platform_enabled: true } } : { data: { statistics: { totalUsers: 9 } } });
  state.post.mockResolvedValue({ data: { title: "Office closed on Friday", message: "The office is closed on Friday for the public holiday." } });
  render(<Notifications />);
  fireEvent.change(screen.getByLabelText("Type"), { target: { value: "warning" } });
  fireEvent.change(await screen.findByLabelText("What is it about?"), { target: { value: "office closed Friday" } });
  fireEvent.click(screen.getByRole("button", { name: "Draft with AI" }));
  fireEvent.click(await screen.findByRole("button", { name: "Use these" }));
  expect(state.post).toHaveBeenCalledWith("admin/notifications/ai/draft", { brief: "office closed Friday", type: "warning" });
  await waitFor(() => expect(screen.getByLabelText("Title")).toHaveValue("Office closed on Friday"));
  expect(screen.getByLabelText("Message")).toHaveValue("The office is closed on Friday for the public holiday.");
  expect(screen.getByLabelText("Type")).toHaveValue("warning");
});
