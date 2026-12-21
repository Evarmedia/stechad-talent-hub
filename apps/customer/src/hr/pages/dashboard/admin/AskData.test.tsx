import type { InternalAxiosRequestConfig } from "axios";
import { expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import api from "@stechad/platform-client/apiService";
import AskData from "./AskData";
import { chartData, contextFor, formatValue, type AskAnswer } from "./askData";

const reply = (config: InternalAxiosRequestConfig, data: unknown, status = 200) => ({ config, status, statusText: "OK", headers: {}, data: status === 200 ? { success: true, data } : data });
const overview = { areas: ["People", "Leave"], not_in_plan: ["Projects"], suggestions: ["How many leave days did each department take this year?", "How many people are in each department?"] };
const plan = { area: "leave", metric: "leave_days", group_by: "department" };
const leave: AskAnswer = {
  supported: true, question: "Leave by department", title: "Leave days by department", chart: "bar", plan,
  answer: "Engineering took the most leave.", explanation: "Leave · Leave days by department · Jan 2026 to Dec 2026",
  result: { columns: ["Department", "Leave days"], rows: [["Engineering", 12], ["Sales", 4.5], ["Finance", null]], unit: "count", truncated: false, hidden: true },
};
const serve = (answers: Array<{ status: number; data: unknown }>, first: { status: number; data: unknown } = { status: 200, data: overview }) => {
  const sent: Array<{ question: string; context: unknown[] }> = [];
  api.setToken("identity");
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    expect(String(config.url).replace(/^\/+/, "")).toBe("analytics/ask");
    const answer = config.method === "get" ? first : answers.shift()!;
    if (config.method === "post") sent.push(JSON.parse(config.data));
    if (answer.status !== 200) throw Object.assign(new Error("Request failed"), { isAxiosError: true, config, response: reply(config, answer.data, answer.status) });
    return reply(config, answer.data);
  };
  return sent;
};

it("answers a suggested question with a table, then sends follow-ups with the earlier plan only", async () => {
  const sent = serve([
    { status: 200, data: leave },
    { status: 200, data: { supported: false, question: "Who took the most?", message: "I can't answer about one person.", suggestions: ["How many leave days by type?"] } },
  ]);
  render(<AskData />);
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
  expect(sent[0]).toEqual({ question: overview.suggestions[0], context: [] });

  fireEvent.change(screen.getByLabelText("Ask a follow-up"), { target: { value: "Who took the most?" } });
  fireEvent.click(screen.getByRole("button", { name: "Ask question" }));
  expect(await screen.findByText("I can't answer about one person.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "How many leave days by type?" })).toBeInTheDocument();
  expect(sent[1]).toEqual({ question: "Who took the most?", context: [{ question: overview.suggestions[0], plan }] });
  expect(screen.getByText(/8 of 10 questions left/)).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Start a new thread" }));
  expect(screen.queryByText("Engineering took the most leave.")).not.toBeInTheDocument();
  expect(screen.getByLabelText("Your question")).toBeInTheDocument();
});

it("shows the server's error and asks again", async () => {
  const sent = serve([{ status: 409, data: { success: false, code: "AI_QUOTA_EXHAUSTED", message: "Your organization has used this month's AI requests." } }, { status: 200, data: leave }]);
  render(<AskData />);
  fireEvent.change(await screen.findByLabelText("Your question"), { target: { value: "Leave by department" } });
  fireEvent.keyDown(screen.getByLabelText("Your question"), { key: "Enter" });
  expect(await screen.findByRole("alert")).toHaveTextContent("Your organization has used this month's AI requests.");
  fireEvent.click(screen.getByRole("button", { name: "Ask again" }));
  expect(await screen.findByText("Engineering took the most leave.")).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(sent).toHaveLength(2);
});

it("explains when the plan doesn't include Ask your data", async () => {
  serve([], { status: 403, data: { success: false, message: "Ask your data needs a plan that includes analytics and AI." } });
  render(<AskData />);
  expect(await screen.findByRole("alert")).toHaveTextContent("needs a plan that includes analytics and AI");
  expect(screen.queryByLabelText("Your question")).not.toBeInTheDocument();
});

it("keeps at most nine earlier plans and shapes rows for the chart", () => {
  const thread = Array.from({ length: 11 }, (_, id) => ({ id, question: `q${id}`, answer: { ...leave, question: `q${id}` } }));
  expect(contextFor(thread).map(entry => entry.question)).toEqual(["q2", "q3", "q4", "q5", "q6", "q7", "q8", "q9", "q10"]);
  expect(contextFor([{ id: 1, question: "x", error: "failed" }])).toEqual([]);
  expect(chartData({ columns: ["Month", "NGN", "USD"], rows: [["Jan 2026", 1000.456, 3]], unit: "money", truncated: false })).toEqual([{ label: "Jan 2026", s0: 1000.46, s1: 3 }]);
  expect(chartData({ columns: ["Department", "Days"], rows: [["Finance", null]], unit: "count", truncated: false })).toEqual([{ label: "Finance", s0: null }]);
  expect(formatValue(2.25, "average")).toBe((2.25).toLocaleString(undefined, { maximumFractionDigits: 1 }));
  expect(formatValue("Sales", "count")).toBe("Sales");
});
