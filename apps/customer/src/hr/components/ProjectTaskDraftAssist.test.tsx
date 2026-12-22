import type { InternalAxiosRequestConfig } from "axios";
import { expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import api from "@stechad/platform-client/apiService";
import ProjectTaskDraftAssist, { type ProjectDraftFields } from "./ProjectTaskDraftAssist";

vi.mock("../../hooks/useAuthContext", () => ({ useAuthContext: () => ({ activeOrganizationId: "a" }) }));
const reply = (config: InternalAxiosRequestConfig, data: unknown, status = 200) => ({ config, status, statusText: "OK", headers: {}, data: status === 200 ? { success: true, data } : data });
const serve = (ai: object, answers: Array<{ status: number; data: unknown }>) => {
  const sent: Record<string, unknown>[] = [];
  api.setToken("identity");
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const url = String(config.url).replace(/^\/+/, "");
    if (url === "organizations/a/ai") return reply(config, { enabled: true, included: true, platform_enabled: true, ...ai });
    expect(url).toBe("projects/ai/tasks"); sent.push(JSON.parse(config.data));
    const answer = answers.shift()!;
    if (answer.status !== 200) throw Object.assign(new Error("Request failed"), { isAxiosError: true, config, response: reply(config, answer.data, answer.status) });
    return reply(config, answer.data);
  };
  return sent;
};
const fields: ProjectDraftFields = { title: " Warehouse app ", description: "Stock tracking", deadline: "2027-03-01T00:00:00.000Z", team: ["Ada Obi"], tasks: [{ title: "Kick-off" }] };

it("sends the project details, previews the tasks and adds them only when asked", async () => {
  const tasks = [{ title: "Design: draft the screens", status: "pending", assignee: "Ada Obi" }, { title: "Build the stock API", status: "pending", assignee: "" }];
  const sent = serve({}, [{ status: 200, data: { tasks: tasks.slice(1) } }, { status: 200, data: { tasks } }]);
  const onUse = vi.fn();
  render(<ProjectTaskDraftAssist fields={fields} onUse={onUse} />);
  fireEvent.click(await screen.findByRole("button", { name: "Draft tasks with AI" }));
  const dialog = await screen.findByRole("dialog");
  expect(await within(dialog).findByText("Build the stock API")).toBeTruthy();
  expect(sent[0]).toEqual({ title: "Warehouse app", description: "Stock tracking", deadline: "2027-03-01", team: ["Ada Obi"], existing_tasks: ["Kick-off"] });
  expect(onUse).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole("button", { name: "Try again" }));
  expect(await within(dialog).findByText("Design: draft the screens")).toBeTruthy();
  expect(within(dialog).getByText("· Ada Obi")).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: "Use these" }));
  expect(onUse).toHaveBeenCalledWith(tasks);
});

it("needs a title, shows the server's message, and stays hidden without AI", async () => {
  serve({}, [{ status: 409, data: { success: false, message: "Your organization has used this month's AI requests." } }]);
  const { unmount } = render(<ProjectTaskDraftAssist fields={{ ...fields, title: " " }} onUse={vi.fn()} />);
  expect((await screen.findByRole("button", { name: "Draft tasks with AI" }) as HTMLButtonElement).disabled).toBe(true);
  expect(screen.getByText("Enter a project title first.")).toBeTruthy();
  unmount();
  render(<ProjectTaskDraftAssist fields={fields} onUse={vi.fn()} />);
  fireEvent.click(await screen.findByRole("button", { name: "Draft tasks with AI" }));
  expect((await screen.findByRole("alert")).textContent).toMatch(/used this month's AI requests/);
  expect((screen.getByRole("button", { name: "Use these" }) as HTMLButtonElement).disabled).toBe(true);
});

it("renders nothing when AI is off for the organization", async () => {
  serve({ enabled: false }, []);
  const { container } = render(<ProjectTaskDraftAssist fields={fields} onUse={vi.fn()} />);
  await new Promise(resolve => setTimeout(resolve, 20));
  expect(container.textContent).toBe("");
});
