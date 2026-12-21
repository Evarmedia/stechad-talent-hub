import type { InternalAxiosRequestConfig } from "axios";
import { expect, it } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import api from "@stechad/platform-client/apiService";
import PinnedAnswers from "./PinnedAnswers";

const result = { columns: ["Department", "Leave days"], rows: [["Engineering", 12], ["Sales", 4]], unit: "count", truncated: false };
const pins = [
  { pin_id: "p1", title: "Leave days by department", thread_id: "t1", entry: 0, available: true, chart: "bar", plan: { group_by: "department", period_from: "2026-10", period_to: "2026-12" }, explanation: "x", result },
  { pin_id: "p2", title: "Leave as a table", thread_id: "t2", entry: 1, available: true, chart: "table", plan: { group_by: "department" }, explanation: "x", result: { ...result, rows: Array.from({ length: 9 }, (_, index) => [`Team ${index}`, index]) } },
  { pin_id: "p3", title: "Projects by status", thread_id: null, entry: null, available: false },
];
const serve = (status = 200, list = pins) => {
  const calls: Array<{ method: string; url: string; body?: unknown }> = [];
  api.setToken("identity");
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const url = String(config.url).replace(/^\/+/, ""), method = String(config.method);
    calls.push({ method, url, body: config.data ? JSON.parse(config.data) : undefined });
    const data = method === "get" ? { success: true, data: { pins: list, limit: 8 } } : { success: true, data: {} };
    if (status !== 200) throw Object.assign(new Error("Request failed"), { isAxiosError: true, config, response: { config, status, statusText: "", headers: {}, data: { success: false, message: "No access", code: "FEATURE_NOT_ENTITLED" } } });
    return { config, status, statusText: "OK", headers: {}, data };
  };
  return calls;
};
const show = () => render(<MemoryRouter><PinnedAnswers /></MemoryRouter>);

it("shows each pin with its months, a table pin's first 6 rows and link, and a pin that can no longer run", async () => {
  serve(); show();
  expect(await screen.findByRole("heading", { name: "Pinned answers" })).toBeInTheDocument();
  expect(screen.getByText("Oct 2026 to Dec 2026")).toBeInTheDocument();
  expect(screen.getByText("As of today")).toBeInTheDocument();
  expect(screen.getByText("Team 5")).toBeInTheDocument();
  expect(screen.queryByText("Team 6")).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Open in Ask your data" })).toHaveAttribute("href", "/admin/ask?thread=t2");
  expect(screen.getByText(/No longer available/)).toBeInTheDocument();
});

it("reorders and removes pins", async () => {
  const calls = serve(); show();
  fireEvent.keyDown(await screen.findByRole("button", { name: "Options for Leave days by department" }), { key: "Enter" });
  fireEvent.keyDown(await screen.findByRole("menuitem", { name: "Move later" }), { key: "Enter" });
  await waitFor(() => expect(calls.find(call => call.method === "put")?.body).toEqual({ pin_ids: ["p2", "p1", "p3"] }));
  fireEvent.click(screen.getByRole("button", { name: "Remove" }));
  await waitFor(() => expect(calls.some(call => call.method === "delete" && call.url === "analytics/ask/pins/p3")).toBe(true));
  expect(screen.queryByText("Projects by status")).not.toBeInTheDocument();
});

it("stays hidden without pins or without access", async () => {
  const calls = serve(403); const { container } = show();
  await waitFor(() => expect(calls.length).toBe(1));
  expect(container).toBeEmptyDOMElement();
  serve(200, []); const empty = show();
  await waitFor(() => expect(empty.container).toBeEmptyDOMElement());
});
