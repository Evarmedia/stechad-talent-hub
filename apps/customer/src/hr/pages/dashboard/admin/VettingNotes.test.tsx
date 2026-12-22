import type { InternalAxiosRequestConfig } from "axios";
import { useState } from "react";
import { expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import api from "@stechad/platform-client/apiService";
import VetRemarkDialog from "./VetRemarkDialog";
import type { ReviewTalent } from "../../../../types/dashboard";

vi.mock("../../../../hooks/useAuthContext", () => ({ useAuthContext: () => ({ activeOrganizationId: "a" }) }));
const reply = (config: InternalAxiosRequestConfig, data: unknown, status = 200) => ({ config, status, statusText: "OK", headers: {}, data: status === 200 ? { success: true, data } : data });
const serve = (answers: Array<{ status: number; data: unknown }>, ai = { enabled: true, included: true, platform_enabled: true }) => {
  const urls: string[] = [];
  api.setToken("identity");
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const url = String(config.url).replace(/^\/+/, "");
    if (url === "organizations/a/ai") return reply(config, ai);
    urls.push(`${config.method} ${url}`);
    const answer = answers.shift()!;
    if (answer.status !== 200) throw Object.assign(new Error("Request failed"), { isAxiosError: true, config, response: reply(config, answer.data, answer.status) });
    return reply(config, answer.data);
  };
  return urls;
};
const talent = { talent_id: "t-1", is_vetted: false, user: { first_name: "Vera" } } as ReviewTalent;
const Page = () => {
  const [remark, setRemark] = useState("Met at the site.");
  const [selected, setSelected] = useState<ReviewTalent | null>(null);
  return <VetRemarkDialog talent={talent} selectedTalent={selected} setSelectedTalent={setSelected} remark={remark} onRemarkChange={setRemark} onVet={() => {}} onResetRemark={() => setRemark("")} />;
};
const open = async () => { fireEvent.click(screen.getByRole("button", { name: "Vet" })); return screen.findByRole("dialog"); };

it("prepares notes, warns about disagreements, and copies them under the remark only when asked", async () => {
  const urls = serve([{ status: 200, data: { has_cv: true, summary: "An electrician with site experience.", strengths: ["Long site experience"], missing: ["No referee"], disagreements: ["CV says 9 years, profile says 5."], questions: ["How many years have you worked?"] } }]);
  render(<Page />);
  const dialog = await open();
  fireEvent.click(await within(dialog).findByRole("button", { name: "Prepare vetting notes" }));
  expect(await within(dialog).findByText("An electrician with site experience.")).toBeInTheDocument();
  expect(within(dialog).getByText("CV and profile disagree")).toBeInTheDocument();
  expect(within(dialog).getByText("How many years have you worked?")).toBeInTheDocument();
  expect(within(dialog).getByRole("textbox")).toHaveValue("Met at the site.");
  fireEvent.click(within(dialog).getByRole("button", { name: "Copy to remark" }));
  expect(within(dialog).getByRole("textbox")).toHaveValue("Met at the site.\n\nAn electrician with site experience.\nStrengths: Long site experience\nMissing: No referee\nCV and profile disagree: CV says 9 years, profile says 5.\nTo check:\n- How many years have you worked?");
  expect(urls).toEqual(["post admin/talents/t-1/ai/vetting-notes"]);
});

it("says when there is no CV and shows errors inline", async () => {
  serve([
    { status: 409, data: { success: false, message: "AI requests for this month are used up." } },
    { status: 200, data: { has_cv: false, summary: "A painter.", strengths: [], missing: ["No CV"], disagreements: [], questions: ["Which projects?"] } },
  ]);
  render(<Page />);
  const dialog = await open();
  fireEvent.click(await within(dialog).findByRole("button", { name: "Prepare vetting notes" }));
  expect(await within(dialog).findByRole("alert")).toHaveTextContent("used up");
  fireEvent.click(within(dialog).getByRole("button", { name: "Prepare vetting notes" }));
  expect(await within(dialog).findByText(/No CV to read/)).toBeInTheDocument();
  expect(within(dialog).queryByText("CV and profile disagree")).not.toBeInTheDocument();
});

it("is not offered without AI", async () => {
  serve([], { enabled: false, included: true, platform_enabled: true });
  render(<Page />);
  const dialog = await open();
  await new Promise(resolve => setTimeout(resolve, 20));
  expect(within(dialog).queryByRole("button", { name: "Prepare vetting notes" })).not.toBeInTheDocument();
});
