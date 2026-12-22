import type { InternalAxiosRequestConfig } from "axios";
import { expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import api from "@stechad/platform-client/apiService";
import AssistantPanel from "./AssistantPanel";

vi.mock("../hooks/useAuthContext", () => ({ useAuthContext: () => ({ activeOrganizationId: "a" }) }));
const reply = (config: InternalAxiosRequestConfig, data: unknown, status = 200) => ({ config, status, statusText: "OK", headers: {}, data: status === 200 ? { success: true, data } : data });
const overview = { actions: [{ name: "my_leave", label: "your leave" }, { name: "my_approvals", label: "your approval queue" }], suggestions: ["How many leave days do I have left?"] };
const serve = (ai: object, answers: Array<{ status: number; data: unknown }>, actions = overview) => {
  const sent: unknown[] = [];
  api.setToken("identity");
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const url = String(config.url).replace(/^\/+/, "");
    if (url === "organizations/a/ai") return reply(config, { enabled: true, included: true, ...ai });
    expect(url).toBe("assistant");
    if (config.method === "get") return reply(config, actions);
    sent.push(JSON.parse(config.data));
    const answer = answers.shift()!;
    if (answer.status !== 200) throw Object.assign(new Error("Request failed"), { isAxiosError: true, config, response: reply(config, answer.data, answer.status) });
    return reply(config, answer.data);
  };
  return sent;
};
const renderPanel = () => render(<MemoryRouter><Routes><Route path="/" element={<AssistantPanel />} /><Route path="/approvals" element={<p>Approvals page</p>} /></Routes></MemoryRouter>);

it("answers with what it looked at and links, sending the whole conversation", async () => {
  const sent = serve({}, [
    { status: 200, data: { reply: "You have 12 days left.", used: [{ action: "my_leave", label: "your leave" }], links: [] } },
    { status: 200, data: { reply: "2 requests wait for you.", used: [{ action: "my_approvals", label: "your approval queue" }], links: [{ label: "Open approvals", path: "/approvals" }] } },
  ]);
  renderPanel();
  fireEvent.click(await screen.findByRole("button", { name: "Assistant" }));
  const panel = await screen.findByRole("dialog");
  expect(within(panel).getByText(/Looks up your leave and your approval queue, with your own access/)).toBeInTheDocument();
  fireEvent.click(within(panel).getByRole("button", { name: "How many leave days do I have left?" }));
  expect(await within(panel).findByText("You have 12 days left.")).toBeInTheDocument();
  expect(within(panel).getByText("Looked at your leave.")).toBeInTheDocument();
  fireEvent.change(within(panel).getByLabelText("Your message"), { target: { value: "Anything to approve?" } });
  fireEvent.keyDown(within(panel).getByLabelText("Your message"), { key: "Enter" });
  fireEvent.click(await within(panel).findByRole("link", { name: "Open approvals" }));
  expect(await screen.findByText("Approvals page")).toBeInTheDocument();
  expect(sent).toEqual([
    { messages: [{ role: "user", text: "How many leave days do I have left?" }] },
    { messages: [{ role: "user", text: "How many leave days do I have left?" }, { role: "assistant", text: "You have 12 days left." }, { role: "user", text: "Anything to approve?" }] },
  ]);
});

it("shows the server's message and tries the same conversation again", async () => {
  const sent = serve({}, [
    { status: 429, data: { success: false, code: "ASSISTANT_DAILY_LIMIT", message: "You've sent 100 messages to the assistant today. It's available again tomorrow." } },
    { status: 200, data: { reply: "You have 12 days left.", used: [], links: [] } },
  ]);
  renderPanel();
  fireEvent.click(await screen.findByRole("button", { name: "Assistant" }));
  const panel = await screen.findByRole("dialog");
  fireEvent.change(within(panel).getByLabelText("Your message"), { target: { value: "My leave?" } });
  fireEvent.click(within(panel).getByRole("button", { name: "Send" }));
  expect(await within(panel).findByText(/sent 100 messages to the assistant today/)).toBeInTheDocument();
  fireEvent.click(within(panel).getByRole("button", { name: "Try again" }));
  expect(await within(panel).findByText("You have 12 days left.")).toBeInTheDocument();
  expect(sent[1]).toEqual(sent[0]);
  fireEvent.click(within(panel).getByRole("button", { name: "New conversation" }));
  expect(within(panel).queryByText("My leave?")).not.toBeInTheDocument();
});

it.each([["AI is off", { enabled: false }, overview], ["the person has no actions", {}, { actions: [], suggestions: [] }]])("is hidden when %s", async (_name, ai, actions) => {
  serve(ai, [], actions);
  renderPanel();
  await new Promise(resolve => setTimeout(resolve, 20));
  expect(screen.queryByRole("button", { name: "Assistant" })).not.toBeInTheDocument();
});
