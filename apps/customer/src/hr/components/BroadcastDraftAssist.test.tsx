import type { InternalAxiosRequestConfig } from "axios";
import { expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import api from "@stechad/platform-client/apiService";
import BroadcastDraftAssist from "./BroadcastDraftAssist";

vi.mock("../../hooks/useAuthContext", () => ({ useAuthContext: () => ({ activeOrganizationId: "a" }) }));
const reply = (config: InternalAxiosRequestConfig, data: unknown, status = 200) => ({ config, status, statusText: "OK", headers: {}, data: status === 200 ? { success: true, data } : data });
const serve = (ai: object, answers: Array<{ status: number; data: unknown }>) => {
  const sent: Record<string, unknown>[] = [];
  api.setToken("identity");
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const url = String(config.url).replace(/^\/+/, "");
    if (url === "organizations/a/ai") return reply(config, { enabled: true, included: true, platform_enabled: true, ...ai });
    expect(url).toBe("admin/notifications/ai/draft"); sent.push(JSON.parse(config.data));
    const answer = answers.shift()!;
    if (answer.status !== 200) throw Object.assign(new Error("Request failed"), { isAxiosError: true, config, response: reply(config, answer.data, answer.status) });
    return reply(config, answer.data);
  };
  return sent;
};

it("drafts from the brief and type, shows the server's message, and fills the form only when asked", async () => {
  const draft = { title: "Office closed on Friday", message: "The office is closed on Friday for the public holiday." };
  const sent = serve({}, [{ status: 409, data: { success: false, code: "AI_QUOTA_EXHAUSTED", message: "Your organization has used this period's AI requests." } }, { status: 200, data: draft }]);
  const onUse = vi.fn();
  render(<BroadcastDraftAssist type="warning" onUse={onUse} />);
  const button = await screen.findByRole("button", { name: "Draft with AI" });
  expect(button).toBeDisabled();
  fireEvent.change(screen.getByLabelText("What is it about?"), { target: { value: "  office closed Friday  " } });
  fireEvent.click(button);
  const dialog = await screen.findByRole("dialog");
  expect(await within(dialog).findByRole("alert")).toHaveTextContent("used this period's AI requests");
  fireEvent.click(within(dialog).getByRole("button", { name: "Try again" }));
  expect(await within(dialog).findByText("Office closed on Friday")).toBeTruthy();
  expect(sent).toEqual([{ brief: "office closed Friday", type: "warning" }, { brief: "office closed Friday", type: "warning" }]);
  expect(onUse).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole("button", { name: "Use these" }));
  expect(onUse).toHaveBeenCalledWith(draft);
});

it("stays hidden without AI", async () => {
  serve({ enabled: false }, []);
  const { container } = render(<BroadcastDraftAssist type="info" onUse={() => {}} />);
  await new Promise(resolve => setTimeout(resolve, 50));
  expect(container.innerHTML).toBe("");
});
