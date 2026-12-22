import type { InternalAxiosRequestConfig } from "axios";
import { useState } from "react";
import { expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import api from "@stechad/platform-client/apiService";
import CvFillAssist from "./CvFillAssist";
import { cvPatch, type CvProfile } from "./cvFill";

vi.mock("../../../hooks/useAuthContext", () => ({ useAuthContext: () => ({ activeOrganizationId: "a" }) }));
const reply = (config: InternalAxiosRequestConfig, data: unknown, status = 200) => ({ config, status, statusText: "OK", headers: {}, data: status === 200 ? { success: true, data } : data });
const profile: CvProfile = { specialization: ["Cloud Computing"], certifications: ["AWS"], languages: ["English", "French"], project_types: [], skill_level: "advanced", years_of_experience: 8 };
const serve = (ai: object, answers: Array<{ status: number; data: unknown }>) => {
  const sent: FormData[] = [];
  api.setToken("identity");
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const url = String(config.url).replace(/^\/+/, "");
    if (url === "organizations/a/ai") return reply(config, { enabled: true, included: true, platform_enabled: true, ...ai });
    expect(url).toBe("talents/ai/cv"); sent.push(config.data as FormData);
    const answer = answers.shift()!;
    if (answer.status !== 200) throw Object.assign(new Error("Request failed"), { isAxiosError: true, config, response: reply(config, answer.data, answer.status) });
    return reply(config, answer.data);
  };
  return sent;
};
const empty = { languages: [], specialization: [], certifications: [], projectTypes: [], skillLevel: "", yearsOfExperience: "" };
function Harness({ initial = empty, onUse }: { initial?: typeof empty; onUse: (patch: object) => void }) {
  const [form, setForm] = useState({ ...initial, cv: null as File | null });
  return <CvFillAssist form={form} onCvChosen={cv => setForm(f => ({ ...f, cv }))} onUse={patch => { onUse(patch); setForm(f => ({ ...f, ...patch })); }} />;
}
const cv = new File(["%PDF-1.4 fake"], "cv.pdf", { type: "application/pdf" });

it("reads the chosen CV with the form's options and fills only when asked", async () => {
  const sent = serve({}, [{ status: 200, data: profile }]);
  const onUse = vi.fn();
  render(<Harness onUse={onUse} />);
  const button = await screen.findByRole("button", { name: "Fill from CV" });
  expect(button).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Fill from your CV (optional)"), { target: { files: [cv] } });
  expect(screen.getByText(/also your CV upload in the last step/)).toBeInTheDocument();
  fireEvent.click(button);
  const dialog = await screen.findByRole("dialog");
  expect(await within(dialog).findByText("English, French")).toBeInTheDocument();
  expect(within(dialog).queryByRole("checkbox")).not.toBeInTheDocument();
  expect(onUse).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole("button", { name: "Use these" }));
  expect(onUse).toHaveBeenCalledWith({ languages: ["English", "French"], specialization: ["Cloud Computing"], certifications: ["AWS"], skillLevel: "advanced", yearsOfExperience: "8" });
  expect(sent[0].get("cv_file")).toBe(cv);
  expect(JSON.parse(String(sent[0].get("options"))).certifications).not.toContain("None");
});

it("keeps what the talent filled unless they choose to replace it", () => {
  const filled = { ...empty, languages: ["Yoruba"], skillLevel: "expert" };
  expect(cvPatch(filled, profile, false)).toEqual({ specialization: ["Cloud Computing"], certifications: ["AWS"], yearsOfExperience: "8" });
  expect(cvPatch(filled, profile, true)).toMatchObject({ languages: ["English", "French"], skillLevel: "advanced" });
});

it("offers to replace filled fields in the preview", async () => {
  serve({}, [{ status: 200, data: profile }]);
  const onUse = vi.fn();
  render(<Harness initial={{ ...empty, languages: ["Yoruba"] }} onUse={onUse} />);
  fireEvent.change(await screen.findByLabelText("Fill from your CV (optional)"), { target: { files: [cv] } });
  fireEvent.click(screen.getByRole("button", { name: "Fill from CV" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(await within(dialog).findByRole("checkbox", { name: /Replace what I've already filled \(languages\)/ }));
  fireEvent.click(within(dialog).getByRole("button", { name: "Use these" }));
  expect(onUse.mock.calls[0][0]).toMatchObject({ languages: ["English", "French"] });
});

it("shows the server's message and changes nothing", async () => {
  serve({}, [{ status: 400, data: { success: false, code: "VALIDATION_ERROR", message: "AI can read a PDF file. Choose one of those." } }]);
  const onUse = vi.fn();
  render(<Harness onUse={onUse} />);
  fireEvent.change(await screen.findByLabelText("Fill from your CV (optional)"), { target: { files: [cv] } });
  fireEvent.click(screen.getByRole("button", { name: "Fill from CV" }));
  expect(await screen.findByText("AI can read a PDF file. Choose one of those.")).toBeInTheDocument();
  expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Use these" })).toBeDisabled();
});

it("is hidden when the plan has no AI", async () => {
  serve({ included: false }, []);
  render(<Harness onUse={() => {}} />);
  await new Promise(resolve => setTimeout(resolve, 50));
  expect(screen.queryByRole("button", { name: "Fill from CV" })).not.toBeInTheDocument();
});

it("keeps Use these disabled until it would change something", async () => {
  serve({}, [{ status: 200, data: { ...profile, specialization: [], certifications: [], skill_level: null, years_of_experience: null } }]);
  render(<Harness initial={{ ...empty, languages: ["Yoruba"] }} onUse={() => {}} />);
  fireEvent.change(await screen.findByLabelText("Fill from your CV (optional)"), { target: { files: [cv] } });
  fireEvent.click(screen.getByRole("button", { name: "Fill from CV" }));
  const dialog = await screen.findByRole("dialog");
  const use = await within(dialog).findByRole("button", { name: "Use these" });
  expect(use).toBeDisabled();
  fireEvent.click(within(dialog).getByRole("checkbox"));
  expect(use).toBeEnabled();
});
