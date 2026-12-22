import type { InternalAxiosRequestConfig } from "axios";
import { expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import api from "@stechad/platform-client/apiService";
import JobDraftAssist, { type JobDraft } from "./JobDraftAssist";

vi.mock("../../hooks/useAuthContext", () => ({ useAuthContext: () => ({ activeOrganizationId: "a" }) }));
const reply = (config: InternalAxiosRequestConfig, data: unknown, status = 200) => ({ config, status, statusText: "OK", headers: {}, data: status === 200 ? { success: true, data } : data });
const draft: JobDraft = { description: "We are hiring a payments engineer.", responsibilities: ["Build payment flows"], requirements: ["3 years of Node.js"], skills: ["Node.js"] };
const serve = (ai: object, answers: Array<{ status: number; data: unknown }>) => {
  const sent: unknown[] = [];
  api.setToken("identity");
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const url = String(config.url).replace(/^\/+/, "");
    if (url === "organizations/a/ai") return reply(config, { enabled: true, included: true, can_manage: false, platform_enabled: true, allowance: null, ...ai });
    expect(url).toBe("jobs/ai/draft"); sent.push(JSON.parse(config.data));
    const answer = answers.shift()!;
    if (answer.status !== 200) throw Object.assign(new Error("Request failed"), { isAxiosError: true, config, response: reply(config, answer.data, answer.status) });
    return reply(config, answer.data);
  };
  return sent;
};

it("drafts from the filled fields and uses the draft only when asked", async () => {
  const sent = serve({}, [{ status: 200, data: { ...draft, description: "First try." } }, { status: 200, data: draft }]);
  const onUse = vi.fn();
  render(<JobDraftAssist fields={{ title: "Payments engineer", location: "Lagos" }} skillOptions={["Node.js", "Go"]} onUse={onUse} />);
  fireEvent.change(await screen.findByLabelText("Anything to include? (optional)"), { target: { value: "Must know Paystack" } });
  fireEvent.click(screen.getByRole("button", { name: "Draft with AI" }));
  const dialog = await screen.findByRole("dialog");
  expect(await within(dialog).findByText("First try.")).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole("button", { name: "Try again" }));
  expect(await within(dialog).findByText("We are hiring a payments engineer.")).toBeInTheDocument();
  expect(onUse).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole("button", { name: "Use this draft" }));
  expect(onUse).toHaveBeenCalledWith(draft);
  expect(sent[0]).toEqual({ title: "Payments engineer", location: "Lagos", notes: "Must know Paystack", skill_options: ["Node.js", "Go"] });
  expect(sent).toHaveLength(2);
});

it("needs a title before drafting", async () => {
  serve({}, []);
  render(<JobDraftAssist fields={{ title: "  " }} onUse={() => {}} />);
  expect(await screen.findByRole("button", { name: "Draft with AI" })).toBeDisabled();
  expect(screen.getByText("Enter a job title first.")).toBeInTheDocument();
});

it("shows the server's message when the allowance is used up, and changes nothing", async () => {
  serve({}, [{ status: 409, data: { success: false, code: "AI_QUOTA_EXHAUSTED", message: "Your organization has used this period's AI requests. They reset on 14 January 2027. Upgrade your plan for more." } }]);
  const onUse = vi.fn();
  render(<JobDraftAssist fields={{ title: "Payments engineer" }} onUse={onUse} />);
  fireEvent.click(await screen.findByRole("button", { name: "Draft with AI" }));
  expect(await screen.findByText(/Upgrade your plan for more/)).toBeInTheDocument();
  expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Use this draft" })).toBeDisabled();
  expect(onUse).not.toHaveBeenCalled();
});

it.each([["a plan without AI", { included: false }], ["an organization that turned AI off", { enabled: false }], ["AI paused by STECHAD", { platform_enabled: false }]])("is hidden for %s", async (_name, ai) => {
  serve(ai, []);
  render(<JobDraftAssist fields={{ title: "Payments engineer" }} onUse={() => {}} />);
  await new Promise(resolve => setTimeout(resolve, 50));
  expect(screen.queryByRole("button", { name: "Draft with AI" })).not.toBeInTheDocument();
});
