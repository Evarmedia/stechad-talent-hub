import type { InternalAxiosRequestConfig } from "axios";
import { useState } from "react";
import { expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import api from "@stechad/platform-client/apiService";
import TalentAiSearch from "./TalentAiSearch";
import { matchesAll, type TalentFilter } from "./talentSearch";

const auth = vi.hoisted(() => ({ activeOrganizationId: "a" }));
vi.mock("../../../../hooks/useAuthContext", () => ({ useAuthContext: () => auth }));
const reply = (config: InternalAxiosRequestConfig, data: unknown, status = 200) => ({ config, status, statusText: "OK", headers: {}, data: status === 200 ? { success: true, data } : data });
const serve = (answers: Array<{ status: number; data: unknown }>, ai = { enabled: true, included: true, platform_enabled: true }) => {
  const sent: unknown[] = [];
  api.setToken("identity");
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const url = String(config.url).replace(/^\/+/, "");
    if (url.startsWith("organizations/")) return reply(config, ai);
    expect(url).toBe("talents/ai/search"); sent.push(JSON.parse(config.data));
    const answer = answers.shift()!;
    if (answer.status !== 200) throw Object.assign(new Error("Request failed"), { isAxiosError: true, config, response: reply(config, answer.data, answer.status) });
    return reply(config, answer.data);
  };
  return sent;
};
const welder = { specialization: ["Welder"], skill_level: "advanced", years_of_experience: 6, has_car: true, user: { country: "Germany" } };
const painter = { specialization: ["Painter"], skill_level: "beginner", years_of_experience: null, has_car: false, user: { browser_location_country: "Germany" } };
const Page = () => {
  const [filters, setFilters] = useState<TalentFilter[]>([]);
  const shown = [welder, painter].filter(talent => matchesAll(talent, filters));
  return <><TalentAiSearch filters={filters} onFilters={setFilters} matching={shown.length} total={2} /><p>Shown: {shown.length}</p></>;
};
const search = async (text: string) => {
  fireEvent.change(await screen.findByLabelText("Describe who you need"), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "Search with AI" }));
};

it("matches every filter kind against a talent", () => {
  const f = (field: string, kind: TalentFilter["kind"], ...values: string[]): TalentFilter => ({ field, kind, values, label: field });
  expect(matchesAll(welder, [f("specialization", "list", "welder", "Plumber")])).toBe(true);
  expect(matchesAll(painter, [f("country", "list", "germany")])).toBe(true); // falls back to the browser country
  expect(matchesAll(welder, [f("skill_level", "level", "intermediate", "advanced", "expert")])).toBe(true);
  expect(matchesAll(welder, [f("skill_level", "level", "expert")])).toBe(false);
  expect(matchesAll(welder, [f("years_min", "number", "5"), f("years_max", "number", "6")])).toBe(true);
  expect(matchesAll(painter, [f("years_max", "number", "10")])).toBe(false); // unknown experience never matches
  expect(matchesAll(painter, [f("has_car", "yesno", "no")])).toBe(true);
  expect(matchesAll(welder, [f("is_freelancer", "yesno", "no")])).toBe(false); // never answered: no match either way
  expect(matchesAll(welder, [f("has_car", "yesno", "yes"), f("specialization", "list", "Painter")])).toBe(false);
  expect(matchesAll(painter, [{ ...f("new_field", "list"), kind: "someday" as TalentFilter["kind"] }])).toBe(true);
});

it("turns a description into removable filters, then clears them", async () => {
  const sent = serve([{ status: 200, data: { supported: true, query: "welders with a car", notes: ["No talent in your pool has specialisation Plumber."], filters: [
    { field: "specialization", kind: "list", values: ["Welder"], label: "Specialisation: Welder" }, { field: "has_car", kind: "yesno", values: ["yes"], label: "Has a car" },
  ] } }]);
  render(<Page />);
  expect(screen.getByText("Shown: 2")).toBeInTheDocument();
  await search("welders with a car");
  expect(await screen.findByText("1 of 2 talents match")).toBeInTheDocument();
  expect(screen.getByText("No talent in your pool has specialisation Plumber.")).toBeInTheDocument();
  expect(sent).toEqual([{ query: "welders with a car" }]);
  fireEvent.click(screen.getByRole("button", { name: "Remove filter: Specialisation: Welder" }));
  expect(screen.queryByText("Specialisation: Welder")).not.toBeInTheDocument();
  expect(screen.getByText("Shown: 1")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Clear" }));
  expect(screen.getByText("Shown: 2")).toBeInTheDocument();
  expect(screen.getByLabelText("Describe who you need")).toHaveValue("");
});

it("explains a description it can't use and searches a suggestion when asked", async () => {
  const sent = serve([
    { status: 200, data: { supported: false, query: "good vibes", message: "None of that matches what talent profiles record.", notes: [], suggestions: ["Welders in Germany"] } },
    { status: 500, data: { success: false, message: "AI is busy, try again." } },
  ]);
  render(<Page />);
  await search("good vibes");
  expect(await screen.findByText("None of that matches what talent profiles record.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Welders in Germany" }));
  expect(await screen.findByRole("alert")).toBeInTheDocument();
  expect(sent).toEqual([{ query: "good vibes" }, { query: "Welders in Germany" }]);
  expect(screen.getByText("Shown: 2")).toBeInTheDocument();
});

it("stays hidden when the organization has no AI", async () => {
  serve([], { enabled: false, included: true, platform_enabled: true });
  render(<Page />);
  await screen.findByText("Shown: 2");
  await new Promise(resolve => setTimeout(resolve, 20));
  expect(screen.queryByLabelText("Describe who you need")).not.toBeInTheDocument();
});

it("drops the search and its filters when the organization changes", async () => {
  serve([{ status: 200, data: { supported: true, query: "welders", notes: [], filters: [{ field: "specialization", kind: "list", values: ["Welder"], label: "Specialisation: Welder" }] } }]);
  const { rerender } = render(<Page />);
  await search("welders");
  expect(await screen.findByText("Shown: 1")).toBeInTheDocument();
  auth.activeOrganizationId = "b";
  rerender(<Page />);
  expect(await screen.findByText("Shown: 2")).toBeInTheDocument();
  expect(screen.queryByText("Specialisation: Welder")).not.toBeInTheDocument();
  auth.activeOrganizationId = "a";
});
