import type { InternalAxiosRequestConfig } from "axios";
import { expect, it } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import api from "@stechad/platform-client/apiService";
import AskData from "./AskData";
import { chartData, formatValue, type AskAnswer, type PinSource } from "./askData";
import { downloadRows, fileName, HIDDEN_NOTE, TOP_NOTE, toCsv } from "./askDownload";

const reply = (config: InternalAxiosRequestConfig, data: unknown, status = 200) => ({ config, status, statusText: "OK", headers: {}, data: status === 200 ? { success: true, data } : data });
const overview = { areas: ["People", "Leave"], not_in_plan: ["Projects"], suggestions: ["How many leave days did each department take this year?", "How many people are in each department?"], pins: [] as PinSource[], pin_limit: 8 };
const plan = { area: "leave", metric: "leave_days", group_by: "department" };
const leave: AskAnswer = {
  supported: true, question: "Leave by department", title: "Leave days by department", chart: "bar", plan,
  answer: "Engineering took the most leave.", explanation: "Leave · Leave days by department · Jan 2026 to Dec 2026",
  result: { columns: ["Department", "Leave days"], rows: [["Engineering", 12], ["Sales", 4.5], ["Finance", null]], unit: "count", truncated: false, hidden: true },
};
type Reply = { status: number; data: unknown };
type Thread = { thread_id: string; title: string; questions: number; updated_at: string };
const show = (path = "/admin/ask") => render(<MemoryRouter initialEntries={[path]}><AskData /></MemoryRouter>);
// A small stand-in for the analytics/ask endpoints: overview, ask, and the saved threads.
const serve = (answers: Reply[], { first = { status: 200, data: overview } as Reply, threads = [] as Thread[], opened = {} as Record<string, unknown> } = {}) => {
  const calls: Array<{ method: string; url: string; body?: Record<string, unknown> }> = [];
  api.setToken("identity");
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const url = String(config.url).replace(/^\/+/, "").split("?")[0], method = String(config.method);
    calls.push({ method, url, body: config.data ? JSON.parse(config.data) : undefined });
    const answer: Reply = url === "analytics/ask" && method === "get" ? first
      : url === "analytics/ask/threads" && method === "get" ? { status: 200, data: { threads, limit: 100 } }
      : url === "analytics/ask/threads" && method === "delete" ? { status: 200, data: { deleted: threads.splice(0).length } }
      : url.startsWith("analytics/ask/threads/") && method === "get" ? { status: 200, data: opened[url.split("/").pop()!] }
      : url === "analytics/ask/pins" && method === "post" ? { status: 200, data: { pin_id: "p-new", ...JSON.parse(config.data) } }
      : url.startsWith("analytics/ask/threads/") && method === "delete" ? { status: 200, data: { deleted: threads.splice(threads.findIndex(item => url.endsWith(item.thread_id)), 1).length } }
      : answers.shift()!;
    expect(answer, `${method} ${url}`).toBeTruthy();
    if (answer.status !== 200) throw Object.assign(new Error("Request failed"), { isAxiosError: true, config, response: reply(config, answer.data, answer.status) });
    return reply(config, answer.data);
  };
  return { calls, asked: () => calls.filter(call => call.method === "post" && call.url === "analytics/ask").map(call => call.body) };
};

it("answers a suggested question with a table, then asks follow-ups in the saved thread", async () => {
  const { asked } = serve([
    { status: 200, data: { ...leave, thread_id: "t1" } },
    { status: 200, data: { thread_id: "t1", supported: false, question: "Who took the most?", message: "I can't answer about one person.", suggestions: ["How many leave days by type?"] } },
  ]);
  show();
  expect(await screen.findByText(/Not in your plan: Projects/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: overview.suggestions[0] }));
  expect(await screen.findByText("Engineering took the most leave.")).toBeInTheDocument();
  const table = screen.getByRole("table");
  expect(within(table).getByText("Engineering")).toBeInTheDocument();
  expect(within(table).getByText("5")).toBeInTheDocument(); // 4.5 days, counts shown whole
  expect(within(table).getByText("Fewer than 3 people")).toBeInTheDocument();
  expect(screen.getByText(/values from fewer than 3 people are hidden/)).toBeInTheDocument();
  expect(screen.getByText(/Leave days by department · Jan 2026 to Dec 2026/)).toBeInTheDocument();
  expect(screen.getByText(/AI can get things wrong/)).toBeInTheDocument();
  expect(asked()[0]).toEqual({ question: overview.suggestions[0] });

  fireEvent.change(screen.getByLabelText("Ask a follow-up"), { target: { value: "Who took the most?" } });
  fireEvent.click(screen.getByRole("button", { name: "Ask question" }));
  expect(await screen.findByText("I can't answer about one person.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "How many leave days by type?" })).toBeInTheDocument();
  expect(asked()[1]).toEqual({ question: "Who took the most?", thread_id: "t1" });
  expect(screen.getByText(/8 of 10 questions left/)).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Start a new thread" }));
  expect(screen.queryByText("Engineering took the most leave.")).not.toBeInTheDocument();
  expect(screen.getByLabelText("Your question")).toBeInTheDocument();
});

it("shows the server's error and asks again", async () => {
  const { asked } = serve([{ status: 409, data: { success: false, code: "AI_QUOTA_EXHAUSTED", message: "Your organization has used this month's AI requests." } }, { status: 200, data: { ...leave, thread_id: "t1" } }]);
  show();
  fireEvent.change(await screen.findByLabelText("Your question"), { target: { value: "Leave by department" } });
  fireEvent.keyDown(screen.getByLabelText("Your question"), { key: "Enter" });
  expect(await screen.findByRole("alert")).toHaveTextContent("Your organization has used this month's AI requests.");
  fireEvent.click(screen.getByRole("button", { name: "Ask again" }));
  expect(await screen.findByText("Engineering took the most leave.")).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(asked()).toHaveLength(2);
});

it("explains when the plan doesn't include Ask your data", async () => {
  const { calls } = serve([], { first: { status: 403, data: { success: false, message: "Ask your data needs a plan that includes analytics and AI." } } });
  show();
  expect(await screen.findByRole("alert")).toHaveTextContent("needs a plan that includes analytics and AI");
  expect(screen.queryByLabelText("Your question")).not.toBeInTheDocument();
  expect(calls.some(call => call.url === "analytics/ask/threads")).toBe(false);
  expect(screen.queryByText("Your history")).not.toBeInTheDocument();
});

it("reopens a saved thread with today's figures and the dated summary, continues it, and deletes history", async () => {
  const threads = [{ thread_id: "t9", title: "Leave by department", questions: 3, updated_at: "2026-12-21T09:00:00Z" }, { thread_id: "t8", title: "Older question", questions: 1, updated_at: "2026-12-01T09:00:00Z" }];
  const opened = { t9: { thread_id: "t9", title: "Leave by department", entries: [
    { question: "Leave by department", asked_at: "2026-12-21T09:00:00Z", supported: true, available: true, title: leave.title, summary: "Engineering took the most leave.", chart: "bar", plan, explanation: leave.explanation, result: leave.result },
    { question: "Projects by status", asked_at: "2026-12-21T09:01:00Z", supported: true, available: false, title: "Projects by status", summary: "Most projects were active." },
    { question: "Who took the most?", asked_at: "2026-12-21T09:02:00Z", supported: false, message: "I can't answer about one person.", suggestions: [] },
  ] } };
  const { calls, asked } = serve([{ status: 200, data: { ...leave, question: "And by type?", answer: "Annual leave leads.", thread_id: "t9" } }], { threads, opened });
  show();
  fireEvent.click(await screen.findByRole("button", { name: /^Leave by department/ }));
  expect(await screen.findAllByText("Summary when asked, 21 Dec 2026")).toHaveLength(2);
  expect(screen.getByText("Engineering took the most leave.")).toBeInTheDocument();
  expect(within(screen.getByRole("table")).getByText("Engineering")).toBeInTheDocument();
  expect(screen.getByText(/No longer available/)).toBeInTheDocument();
  expect(screen.getByText("Most projects were active.")).toBeInTheDocument();
  expect(screen.getByText("I can't answer about one person.")).toBeInTheDocument();
  expect(screen.getByText(/7 of 10 questions left/)).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText("Ask a follow-up"), { target: { value: "And by type?" } });
  fireEvent.click(screen.getByRole("button", { name: "Ask question" }));
  expect(await screen.findByText("Annual leave leads.")).toBeInTheDocument();
  expect(asked()).toEqual([{ question: "And by type?", thread_id: "t9" }]);

  fireEvent.click(screen.getByRole("button", { name: "Delete thread: Leave by department" }));
  await waitFor(() => expect(screen.queryByText("Annual leave leads.")).not.toBeInTheDocument());
  expect(calls.some(call => call.method === "delete" && call.url === "analytics/ask/threads/t9")).toBe(true);
  fireEvent.click(await screen.findByRole("button", { name: "Delete all history" }));
  fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Delete all history" }));
  expect(await screen.findByText(/Questions you ask are saved here/)).toBeInTheDocument();
  expect(calls.some(call => call.method === "delete" && call.url === "analytics/ask/threads")).toBe(true);
});

it("shapes rows for the chart and formats values", () => {
  expect(chartData({ columns: ["Month", "NGN", "USD"], rows: [["Jan 2026", 1000.456, 3]], unit: "money", truncated: false })).toEqual([{ label: "Jan 2026", s0: 1000.46, s1: 3 }]);
  expect(chartData({ columns: ["Department", "Days"], rows: [["Finance", null]], unit: "count", truncated: false })).toEqual([{ label: "Finance", s0: null }]);
  expect(formatValue(2.25, "average")).toBe((2.25).toLocaleString(undefined, { maximumFractionDigits: 1 }));
  expect(formatValue("Sales", "count")).toBe("Sales");
});

it("pins an answer to the dashboard, shows it as pinned, and stops at the limit", async () => {
  const { calls } = serve([{ status: 200, data: { ...leave, thread_id: "t1", entry: 0 } }]);
  show();
  fireEvent.click(await screen.findByRole("button", { name: overview.suggestions[0] }));
  fireEvent.click(await screen.findByRole("button", { name: "Pin to dashboard" }));
  expect(await screen.findByRole("button", { name: "Pinned" })).toBeDisabled();
  expect(calls.find(call => call.url === "analytics/ask/pins")?.body).toEqual({ thread_id: "t1", entry: 0 });
  expect(screen.getByRole("button", { name: "Download CSV" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Download Excel" })).toBeInTheDocument();
});

it("turns pinning off at 8 pins, and marks a reopened answer that is already pinned", async () => {
  const pins = Array.from({ length: 8 }, (_, index) => ({ pin_id: `p${index}`, thread_id: index ? `other${index}` : "t9", entry: 0 }));
  const opened = { t9: { thread_id: "t9", title: "Leave", entries: [
    { question: "Leave by department", asked_at: "2026-12-21T09:00:00Z", supported: true, available: true, title: leave.title, summary: "Then.", chart: "bar", plan, explanation: leave.explanation, result: leave.result },
    { question: "By type", asked_at: "2026-12-21T09:01:00Z", supported: true, available: true, title: "By type", summary: "Annual.", chart: "bar", plan, explanation: leave.explanation, result: leave.result },
  ] } };
  serve([], { first: { status: 200, data: { ...overview, pins } }, opened, threads: [{ thread_id: "t9", title: "Leave", questions: 2, updated_at: "2026-12-21T09:01:00Z" }] });
  show("/admin/ask?thread=t9"); // a pin's "Open in Ask your data" link
  expect(await screen.findByText("Then.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Pinned" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Pin to dashboard" })).toBeDisabled();
  expect(screen.getByText("You can pin up to 8. Remove one from your dashboard first.")).toBeInTheDocument();
});

it("downloads hold the question and period on top, blanks for hidden values, and say why", () => {
  if (!leave.supported) throw new Error("fixture");
  const rows = downloadRows(leave);
  expect(rows[0]).toEqual(["Leave by department", leave.explanation]);
  expect(rows.slice(2, 6)).toEqual([["Department", "Leave days"], ["Engineering", 12], ["Sales", 4.5], ["Finance", ""]]);
  expect(rows.at(-1)).toEqual([HIDDEN_NOTE]);
  expect(downloadRows({ ...leave, result: { ...leave.result, truncated: true } }).slice(-2)).toEqual([[TOP_NOTE], [HIDDEN_NOTE]]);
  expect(fileName("Leave days by department", "xlsx", new Date(2026, 11, 21))).toBe("leave-days-by-department-2026-12-21.xlsx");
  expect(toCsv([["=SUM(A1)", 'Say "hi", ok'], [-3, ""]])).toBe(`'=SUM(A1),"Say ""hi"", ok"\r\n-3,`);
});
