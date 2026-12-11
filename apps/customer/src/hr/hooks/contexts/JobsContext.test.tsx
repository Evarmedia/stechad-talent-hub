import { beforeEach, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import type { InternalAxiosRequestConfig } from "axios";
import api from "@stechad/platform-client/apiService";
import { JobsProvider, useJobsContext } from "./JobsContext";

vi.mock("../../../hooks/useAuthContext.jsx", () => ({ useAuthContext: () => ({ user: { user_id: "u1", role: "admin", role_details: { permissions_managed: true }, effective_permissions: ["hr.recruitment"] } }) }));

let requests: string[];
beforeEach(() => {
  requests = [];
  api.setToken("token");
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const url = String(config.url).replace(/^.*\/api\//, "").replace(/^\/+/, "");
    requests.push(url);
    const data = url.startsWith("jobs/organization/") ? { jobs_id: "j1", title: "Own job" } : { jobs: [{ jobs_id: "j1", title: "Own job" }] };
    return { config, data: { success: true, data }, status: 200, statusText: "OK", headers: {} };
  };
});

function Probe() {
  const { jobs, getJobById } = useJobsContext();
  return <><p>{jobs.map((job: { title: string }) => job.title).join(",")}</p><button onClick={() => void getJobById("j1")}>open</button></>;
}

// The public /jobs board always shows STECHAD's openings; HR screens must use the signed-in organization's jobs.
it("loads the selected organization's jobs, not the public board", async () => {
  render(<JobsProvider><Probe /></JobsProvider>);
  expect(await screen.findByText("Own job")).toBeInTheDocument();
  screen.getByRole("button", { name: "open" }).click();
  await waitFor(() => expect(requests).toContain("jobs/organization/j1"));
  expect(requests.filter((url) => url.split("?")[0] === "jobs")).toEqual([]);
  expect(requests.some((url) => url.split("?")[0] === "jobs/organization")).toBe(true);
});
