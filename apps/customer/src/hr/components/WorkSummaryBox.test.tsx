import { useState } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import WorkSummaryBox from "./WorkSummaryBox";

const state = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("../../hooks/useAuthContext", () => ({ useAuthContext: () => ({ activeOrganizationId: "a" }) }));
vi.mock("@stechad/platform-client/apiService", () => ({ default: { get: state.get, post: state.post } }));
const on = { included: true, enabled: true, platform_enabled: true }, note = "fixed d printer nd called 3 client", better = "- Fixed the printer\n- Called 3 clients";
const changed = vi.fn();
function Form({ disabled = false }) { const [text, setText] = useState(""); return <WorkSummaryBox aria-label="Summary" value={text} disabled={disabled} onChange={(next) => { changed(next); setText(next); }} />; }
const box = () => screen.getByLabelText("Summary"), type = (value: string) => fireEvent.change(box(), { target: { value } });
beforeEach(() => { vi.clearAllMocks(); state.get.mockResolvedValue({ data: on }); state.post.mockResolvedValue({ data: { text: better } }); });

it("improves a long enough summary in the box, and can put the original back", async () => {
  render(<Form />); const button = await screen.findByRole("button", { name: "Improve with AI" });
  expect(button).toBeDisabled(); type("Fixed the printer"); expect(button).toBeDisabled(); expect(screen.getByRole("status")).toHaveTextContent("at least 20 characters");
  type(` ${note} `); expect(button).toBeEnabled(); fireEvent.click(button); expect(box()).toHaveAttribute("readonly");
  await waitFor(() => expect(box()).toHaveValue(better)); expect(state.post).toHaveBeenCalledWith("staff/attendance/ai/summary", { text: note });
  expect(button).toBeDisabled(); expect(screen.getByRole("status")).toHaveTextContent("Check it before you clock out."); // already improved: no second request for the same text
  type(`${better}\n- Wrote the report`); expect(button).toBeEnabled();
  fireEvent.click(screen.getByRole("button", { name: "Undo" })); expect(box()).toHaveValue(` ${note} `); expect(screen.queryByRole("button", { name: "Undo" })).not.toBeInTheDocument();
});
it("keeps the text and says why when AI can't do it", async () => {
  state.post.mockRejectedValue(new Error("Your organization has used this period's AI requests.")); render(<Form />);
  const button = await screen.findByRole("button", { name: "Improve with AI" }); type(note); fireEvent.click(button);
  expect(await screen.findByRole("alert")).toHaveTextContent("used this period's AI requests"); expect(box()).toHaveValue(note); expect(box()).not.toHaveAttribute("readonly"); expect(button).toBeEnabled();
});
it("drops an answer that comes after the box is gone", async () => {
  let answer = (_: unknown) => {}; state.post.mockReturnValue(new Promise((resolve) => { answer = resolve; })); const view = render(<Form />);
  const button = await screen.findByRole("button", { name: "Improve with AI" }); type(note); fireEvent.click(button); view.unmount(); changed.mockClear();
  await act(async () => { answer({ data: { text: better } }); }); expect(changed).not.toHaveBeenCalled();
});
it("keeps what is being saved when the answer comes while clocking out", async () => {
  let answer = (_: unknown) => {}; state.post.mockReturnValue(new Promise((resolve) => { answer = resolve; })); const view = render(<Form />);
  const button = await screen.findByRole("button", { name: "Improve with AI" }); type(note); fireEvent.click(button); view.rerender(<Form disabled />);
  await act(async () => { answer({ data: { text: better } }); }); expect(box()).toHaveValue(note);
  view.rerender(<Form />); expect(box()).toHaveValue(note); expect(button).toBeEnabled(); // clocking out failed: it can be asked again
});
it.each([["the organization turned AI off", { enabled: false }], ["the plan has no AI", { included: false }], ["STECHAD turned AI off", { platform_enabled: false }]])("is only the box when %s", async (_, change) => {
  state.get.mockResolvedValue({ data: { ...on, ...change } }); render(<Form />); await act(async () => {});
  type(note); expect(screen.queryByRole("button")).not.toBeInTheDocument(); expect(screen.queryByRole("status")).not.toBeInTheDocument();
});
