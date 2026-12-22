import type { InternalAxiosRequestConfig } from "axios";
import { expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import api from "@stechad/platform-client/apiService";
import AssistantPanel from "./AssistantPanel";

vi.mock("../hooks/useAuthContext", () => ({ useAuthContext: () => ({ activeOrganizationId: "a" }) }));
const reply = (config: InternalAxiosRequestConfig, data: unknown, status = 200) => ({ config, status, statusText: "OK", headers: {}, data: status === 200 ? { success: true, data } : data });
const overview = { actions: [{ name: "my_leave", label: "your leave" }, { name: "my_approvals", label: "your approval queue" }], suggestions: ["How many leave days do I have left?"] };
const serve = (ai: object, answers: Array<{ status: number; data: unknown }>, actions: { actions: { name: string; label: string; changes?: boolean }[]; suggestions: string[] } = overview, other?: (config: InternalAxiosRequestConfig, url: string) => unknown) => {
  const sent: unknown[] = [];
  api.setToken("identity");
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const url = String(config.url).replace(/^\/+/, "");
    if (url === "organizations/a/ai") return reply(config, { enabled: true, included: true, platform_enabled: true, ...ai });
    if (other && url !== "assistant") return other(config, url);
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

it.each([["AI is off", { enabled: false }, overview], ["STECHAD paused AI", { platform_enabled: false }, overview], ["the person has no actions", {}, { actions: [], suggestions: [] }]])("is hidden when %s", async (_name, ai, actions) => {
  serve(ai, [], actions);
  renderPanel();
  await new Promise(resolve => setTimeout(resolve, 20));
  expect(screen.queryByRole("button", { name: "Assistant" })).not.toBeInTheDocument();
});

it("shows a change as a Confirm card: Cancel changes nothing, Confirm sends the page's own request once", async () => {
  const leave = { title: "Request leave", lines: [["Type", "Annual Leave"], ["Dates", "4 Jan 2027 – 6 Jan 2027 (3 days)"]], confirm: "Send request", done: "Your leave request is sent for approval.", request: { method: "post", path: "staff/leave", body: { leave_type: "Annual Leave", start_date: "2027-01-04", end_date: "2027-01-06", reason: "" } } };
  const requests: unknown[] = [];
  const changed = vi.fn();
  window.addEventListener("stechad:workforce-changed", changed);
  const sent = serve({}, [
    { status: 200, data: { reply: "Check the details and press Confirm, or Cancel.", used: [], links: [], proposal: { action: "request_leave", ...leave } } },
    { status: 200, data: { reply: "Check the details and press Confirm, or Cancel.", used: [], links: [], proposal: { action: "request_leave", ...leave } } },
  ], { actions: [{ name: "my_leave", label: "your leave" }, { name: "request_leave", label: "requesting leave", changes: true }], suggestions: [] }, (config, url) => {
    requests.push({ url, method: config.method, body: JSON.parse(config.data) });
    if (requests.length === 1) throw Object.assign(new Error("Request failed"), { isAxiosError: true, config, response: reply(config, { success: false, message: "End date cannot be before start date" }, 400) });
    return reply(config, {});
  });
  renderPanel();
  fireEvent.click(await screen.findByRole("button", { name: "Assistant" }));
  const panel = await screen.findByRole("dialog");
  expect(within(panel).getByText("Looks up your leave and helps with requesting leave, with your own access. Nothing changes until you press Confirm.")).toBeInTheDocument();
  const ask = (text: string) => { fireEvent.change(within(panel).getByLabelText("Your message"), { target: { value: text } }); fireEvent.click(within(panel).getByRole("button", { name: "Send" })); };

  ask("Book annual leave 4 to 6 January");
  const first = await within(panel).findByRole("region", { name: "Request leave" });
  expect(within(first).getByText("4 Jan 2027 – 6 Jan 2027 (3 days)")).toBeInTheDocument();
  fireEvent.click(within(first).getByRole("button", { name: "Cancel" }));
  expect(within(first).getByText("Cancelled. Nothing was changed.")).toBeInTheDocument();
  expect(within(first).queryByRole("button", { name: "Send request" })).not.toBeInTheDocument();

  ask("Actually, book it");
  await within(panel).findAllByRole("region", { name: "Request leave" });
  const second = within(panel).getAllByRole("region", { name: "Request leave" })[1];
  expect(sent[1]).toEqual({ messages: [{ role: "user", text: "Book annual leave 4 to 6 January" }, { role: "assistant", text: "Check the details and press Confirm, or Cancel. [Request leave: cancelled by the person]" }, { role: "user", text: "Actually, book it" }] });
  fireEvent.click(within(second).getByRole("button", { name: "Send request" }));
  expect(await within(second).findByText("End date cannot be before start date")).toBeInTheDocument();
  fireEvent.click(within(second).getByRole("button", { name: "Send request" }));
  expect(await within(second).findByText("Your leave request is sent for approval.")).toBeInTheDocument();
  expect(within(second).queryByRole("button", { name: "Send request" })).not.toBeInTheDocument();
  expect(requests).toEqual([1, 2].map(() => ({ url: "staff/leave", method: "post", body: leave.request.body })));
  expect(changed).toHaveBeenCalledTimes(1);
  window.removeEventListener("stechad:workforce-changed", changed);
});

it("previews the work report PDF in a new tab, sending nothing, and shows why a preview failed", async () => {
  const report = { title: "Email your work report", lines: [["To", "Mia Member (mia@example.test)"], ["Report", "Overview\nI built the payroll export."]], confirm: "Send report", done: "Your work report is sent to Mia Member.", request: { method: "post", path: "staff/attendance/work-report", body: { month: "2026-11" } }, preview: { method: "post", path: "staff/attendance/work-report/preview", body: { month: "2026-11" } } };
  const requests: string[] = [];
  serve({}, [{ status: 200, data: { reply: "Check the details and press Confirm, or Cancel.", used: [], links: [], proposal: { action: "email_work_report", ...report } } }], { actions: [{ name: "email_work_report", label: "emailing your work report", changes: true }], suggestions: [] }, (config, url) => {
    requests.push(url);
    if (requests.length === 2) throw Object.assign(new Error("Request failed"), { isAxiosError: true, config, response: { config, status: 409, statusText: "", headers: {}, data: new Blob([JSON.stringify({ success: false, message: "You have no work summaries for November 2026." })], { type: "application/json" }) } });
    return { config, status: 200, statusText: "OK", headers: {}, data: new Blob(["%PDF-"], { type: "application/pdf" }) };
  });
  const tab = { location: { href: "" }, close: vi.fn() };
  const open = vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
  const made: Blob[] = [];
  URL.createObjectURL = vi.fn((file: Blob) => { made.push(file); return "blob:report"; });
  renderPanel();
  fireEvent.click(await screen.findByRole("button", { name: "Assistant" }));
  const panel = await screen.findByRole("dialog");
  fireEvent.change(within(panel).getByLabelText("Your message"), { target: { value: "Email my work report" } });
  fireEvent.click(within(panel).getByRole("button", { name: "Send" }));
  const card = await within(panel).findByRole("region", { name: "Email your work report" });

  fireEvent.click(within(card).getByRole("button", { name: "Preview PDF" }));
  await vi.waitFor(() => expect(tab.location.href).toBe("blob:report"));
  expect(open).toHaveBeenCalledWith("", "_blank");
  expect(made[0].type).toBe("application/pdf");
  fireEvent.click(within(card).getByRole("button", { name: "Preview PDF" }));
  expect(await within(card).findByText("You have no work summaries for November 2026.")).toBeInTheDocument();
  expect(tab.close).toHaveBeenCalled();
  expect(requests).toEqual(["staff/attendance/work-report/preview", "staff/attendance/work-report/preview"]);
  expect(within(card).getByRole("button", { name: "Send report" })).toBeEnabled();
  open.mockRestore();
});

it("keeps a card confirmed when the next answer arrives later", async () => {
  const card = { title: "Clock in", lines: [["When", "Now (09:02)"]], confirm: "Clock in", done: "You're clocked in.", request: { method: "post", path: "staff/attendance/clock-in", body: {} } };
  let release!: () => void;
  const later = new Promise<void>(resolve => { release = resolve; });
  api.setToken("identity");
  let asked = 0;
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const url = String(config.url).replace(/^\/+/, "");
    if (url === "organizations/a/ai") return reply(config, { enabled: true, included: true, platform_enabled: true });
    if (url === "staff/attendance/clock-in") return reply(config, {});
    if (config.method === "get") return reply(config, { actions: [{ name: "clock_in", label: "clocking in", changes: true }], suggestions: [] });
    if (++asked === 1) return reply(config, { reply: "Check the details and press Confirm, or Cancel.", used: [], links: [], proposal: { action: "clock_in", ...card } });
    await later;
    return reply(config, { reply: "Anything else?", used: [], links: [] });
  };
  renderPanel();
  fireEvent.click(await screen.findByRole("button", { name: "Assistant" }));
  const panel = await screen.findByRole("dialog");
  const ask = (text: string) => { fireEvent.change(within(panel).getByLabelText("Your message"), { target: { value: text } }); fireEvent.click(within(panel).getByRole("button", { name: "Send" })); };
  ask("Clock me in");
  const region = await within(panel).findByRole("region", { name: "Clock in" });
  ask("Thanks");
  fireEvent.click(within(region).getByRole("button", { name: "Clock in" }));
  expect(await within(region).findByText("You're clocked in.")).toBeInTheDocument();
  release();
  expect(await within(panel).findByText("Anything else?")).toBeInTheDocument();
  expect(within(region).getByText("You're clocked in.")).toBeInTheDocument();
  expect(within(region).queryByRole("button", { name: "Clock in" })).not.toBeInTheDocument();
});

it("shows a data answer with its table, pins it, and opens it full size", async () => {
  const pins: unknown[] = [];
  const answer = { thread_id: "t1", entry: 0, question: "Leave days by department this year", title: "Leave days by department", answer: "Engineering took the most.", chart: "table", plan: {}, explanation: "Leave · Leave days by department · Jan 2026 to Dec 2026", result: { columns: ["Department", "Leave days"], rows: [["Engineering", 12], ["Sales", 4]], unit: "count", truncated: false }, full_size: true };
  serve({}, [{ status: 200, data: { reply: "Engineering took the most leave this year.", used: [{ action: "ask_data", label: "your organization's data" }], links: [], answers: [answer] } }],
    { actions: [{ name: "ask_data", label: "your organization's data" }], suggestions: [] }, (config, url) => { pins.push({ url, body: JSON.parse(config.data) }); return reply(config, { pin_id: "p1", thread_id: "t1", entry: 0 }); });
  render(<MemoryRouter><Routes><Route path="/" element={<AssistantPanel />} /><Route path="/admin/ask" element={<p>Data answers page</p>} /></Routes></MemoryRouter>);
  fireEvent.click(await screen.findByRole("button", { name: "Assistant" }));
  const panel = await screen.findByRole("dialog");
  fireEvent.change(within(panel).getByLabelText("Your message"), { target: { value: "Leave by department?" } });
  fireEvent.click(within(panel).getByRole("button", { name: "Send" }));
  const figures = await within(panel).findByRole("region", { name: "Leave days by department" });
  expect(within(within(figures).getByRole("table")).getByText("Engineering")).toBeInTheDocument();
  expect(within(figures).getByRole("button", { name: "Download CSV" })).toBeInTheDocument();
  fireEvent.click(within(figures).getByRole("button", { name: "Pin to dashboard" }));
  expect(await within(figures).findByRole("button", { name: "Pinned" })).toBeDisabled();
  expect(pins).toEqual([{ url: "analytics/ask/pins", body: { thread_id: "t1", entry: 0 } }]);
  fireEvent.click(within(figures).getByRole("link", { name: "Open full size" }));
  expect(await screen.findByText("Data answers page")).toBeInTheDocument();
});
