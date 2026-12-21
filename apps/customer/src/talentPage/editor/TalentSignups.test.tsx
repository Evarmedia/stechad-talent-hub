import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import App from "../../App";
import api from "@stechad/platform-client/apiService";
import type { DuplicateReason } from "./model";

// An in-memory backend: one organization whose talent page has two people waiting.
type Row = { talent_id: string; status: "pending" | "approved" | "declined"; name: string; email: string; skill: string; city: string | null; country: string | null; has_cv: boolean; joined_via: string; joined_at: string; decided_at: string | null; decided_by: string | null; interested_job: { job_id: string; title: string } | null };
let calls: { url: string; method: string; body: Record<string, unknown> }[], rows: Row[];
const person = (talent_id: string, name: string, extra: Partial<Row> = {}): Row => ({ talent_id, status: "pending", name, email: `${name.split(" ")[0].toLowerCase()}@example.test`, skill: "Welding", city: "Ibadan", country: "Nigeria", has_cv: true, joined_via: "talent_page", joined_at: "2026-12-12T10:00:00Z", decided_at: null, decided_by: null, interested_job: null, ...extra });
const counts = () => ({ pending: rows.filter((row) => row.status === "pending").length, approved: rows.filter((row) => row.status === "approved").length, declined: rows.filter((row) => row.status === "declined").length, joined_last_30_days: rows.length });
beforeEach(() => {
  calls = [];
  rows = [person("t1", "Ada Obi", { interested_job: { job_id: "j1", title: "Site engineer" } }), person("t2", "Bayo Ade"), person("t3", "Chi Eze", { status: "approved", decided_by: "Samira", decided_at: "2026-12-12T11:00:00Z" })];
  window.history.replaceState({}, "", "/organization/talent-page/sign-ups"); sessionStorage.clear(); localStorage.clear(); api.setToken("owner"); api.setOrganization("a");
  api.api.defaults.adapter = async (config) => {
    const url = "/" + (config.url || "").replace(/^\/+/, ""), method = (config.method || "get").toUpperCase(), body = config.data && typeof config.data === "string" ? JSON.parse(config.data) : {};
    calls.push({ url, method, body });
    let data: unknown;
    if (url === "/auth/me") data = { user: { user_id: "u1", first_name: "Samira", email: "owner@example.test", role: null, effective_permissions: [] }, organizations: [{ organization_id: "a", name: "Kora Studio", membership_role: "owner" }], active_organization_id: "a", features: ["hr.talent_page"] };
    else if (url === "/organizations/a/products") data = { products: [{ product_key: "hr", name: "HR", status: "available", activation: { status: "active" }, can_access: false }], can_manage: true };
    else if (url === "/organizations/a/join-requests") data = { requests: [] };
    else if (url === "/organizations/a/talent-page/sign-ups/summary") data = { counts: counts() };
    else if (url === "/organizations/a/talent-page/sign-ups") data = { status: config.params.status, counts: counts(), signups: rows.filter((row) => row.status === config.params.status), next_offset: null };
    else if (url === "/organizations/a/talent-page/sign-ups/t1/cv") data = { url: "https://storage.example.test/cv.pdf" };
    else if (/\/sign-ups\/t\d\/decision$/.test(url)) {
      const row = rows.find((entry) => url.includes(`/${entry.talent_id}/`))!;
      row.status = body.decision === "approve" ? "approved" : "declined"; row.decided_by = "Samira";
      data = { signup: row, counts: counts() };
    } else throw new Error(`Unexpected request ${method} ${url}`);
    return { config, data: { success: true, data }, status: 200, statusText: "OK", headers: {} };
  };
});

it("lists people waiting with counts, approves one and declines another after confirming, keeping the link count in step", async () => {
  render(<App />);
  const list = await screen.findByRole("region", { name: "Waiting" });
  expect(await within(list).findByText("Ada Obi", { selector: "p" })).toBeInTheDocument();
  expect(within(list).getByText("Site engineer")).toBeInTheDocument();
  expect(screen.getByRole("region", { name: "Sign-up counts" })).toHaveTextContent("Waiting for approval2");
  const sidebar = screen.getByRole("navigation", { name: "Organization console" });
  expect(await within(sidebar).findByRole("link", { name: /^Talent page\W+2 waiting for approval$/ })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /^Sign-ups\W+2 waiting for approval$/ })).toHaveAttribute("aria-current", "page");

  fireEvent.click(within(list).getByRole("button", { name: "Approve Ada Obi" }));
  expect(await screen.findByText("Ada Obi is in your talent pool. We've let them know.")).toBeInTheDocument();
  expect(within(list).queryByText("Ada Obi", { selector: "p" })).not.toBeInTheDocument();
  expect(calls.find((call) => call.url.endsWith("/t1/decision"))?.body).toEqual({ decision: "approve" });
  expect(within(sidebar).getByRole("link", { name: /^Talent page\W+1 waiting for approval$/ })).toBeInTheDocument();

  fireEvent.click(within(list).getByRole("button", { name: "Decline Bayo Ade" }));
  const dialog = await screen.findByRole("alertdialog");
  expect(dialog).toHaveTextContent("delete their CV");
  expect(calls.some((call) => call.url.endsWith("/t2/decision"))).toBe(false);
  fireEvent.click(within(dialog).getByRole("button", { name: "Decline" }));
  expect(await screen.findByText(/Bayo Ade was declined/)).toBeInTheDocument();
  expect(calls.find((call) => call.url.endsWith("/t2/decision"))?.body).toEqual({ decision: "decline" });
  expect(screen.getByText(/No one is waiting/)).toBeInTheDocument();
  expect(within(sidebar).getByRole("link", { name: "Talent page" })).toBeInTheDocument();
});

it("shows decided people by status, lets a declined person be approved later, and opens CVs in a new tab", async () => {
  rows[1].status = "declined";
  render(<App />);
  fireEvent.click(await screen.findByRole("button", { name: "In your pool (1)" }));
  expect(await screen.findByText(/Approved by Samira/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Declined (1)" }));
  const declined = await screen.findByRole("region", { name: "Declined" });
  expect(await within(declined).findByText("Bayo Ade", { selector: "p" })).toBeInTheDocument();
  expect(within(declined).queryByRole("button", { name: /Decline/ })).not.toBeInTheDocument();
  fireEvent.click(within(declined).getByRole("button", { name: "Approve Bayo Ade" }));
  expect(await screen.findByText("Bayo Ade is in your talent pool. We've let them know.")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: /Waiting/ }));
  const tab = { opener: {}, location: { href: "" }, close: vi.fn() };
  const open = vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
  fireEvent.click(await screen.findByRole("button", { name: "View CV of Ada Obi (opens in a new tab)" }));
  await waitFor(() => expect(tab.location.href).toBe("https://storage.example.test/cv.pdf"));
  expect(tab.opener).toBeNull();
  open.mockRestore();
});

it("flags a possible duplicate, shows the other person on their tab, and stops flagging the pair once dismissed", async () => {
  const chi = { talent_id: "t3", name: "Chi Eze", email: "chi@example.test", status: "approved" as const, reasons: ["phone", "name_birthday"] as DuplicateReason[] };
  const bayo = { talent_id: "t2", name: "Bayo Ade", email: "bayo@example.test", status: "pending" as const, reasons: ["phone"] as DuplicateReason[] };
  const withDuplicates = rows.map((row) => ({ ...row, duplicates: row.talent_id === "t1" ? [chi, bayo] : row.talent_id === "t2" ? [{ ...bayo, talent_id: "t1", name: "Ada Obi", email: "ada@example.test" }] : undefined }));
  const adapter = api.api.defaults.adapter as (config: Parameters<NonNullable<typeof api.api.defaults.adapter>>[0]) => Promise<{ data: { data: { signups: unknown[] } } }>;
  api.api.defaults.adapter = async (config) => {
    const url = "/" + (config.url || "").replace(/^\/+/, "");
    if (/\/duplicates\/t\d\/dismiss$/.test(url)) { calls.push({ url, method: "POST", body: {} }); return { config, data: { success: true, data: { dismissed: true } }, status: 200, statusText: "OK", headers: {} }; }
    const response = await adapter(config);
    if (url === "/organizations/a/talent-page/sign-ups" && config.params.status === "pending") response.data.data.signups = withDuplicates.filter((row) => row.status === "pending");
    // Chi is on the second page of the pool, so Show has to page on to reach them.
    if (url === "/organizations/a/talent-page/sign-ups" && config.params.status === "approved") Object.assign(response.data.data, config.params.offset ? { next_offset: null } : { signups: [person("t5", "Dee Uko", { status: "approved" })], next_offset: 1 });
    return response as never;
  };
  const scroll = vi.fn(); Element.prototype.scrollIntoView = scroll;
  render(<App />);
  const list = await screen.findByRole("region", { name: "Waiting" });
  expect(await within(list).findByText("Same phone number and same name and birthday as Chi Eze (in your pool).")).toBeInTheDocument();
  expect(within(list).getAllByText(/^Possible duplicate$/)).toHaveLength(2);

  // Dismissing Ada/Bayo clears the flag on both rows and is never a decision.
  fireEvent.click(within(list).getByRole("button", { name: "Not the same person as Bayo Ade" }));
  expect(await screen.findByText("Ada Obi won't be flagged as Bayo Ade again.")).toBeInTheDocument();
  expect(calls.find((call) => call.url.includes("/duplicates/"))?.url).toBe("/organizations/a/talent-page/sign-ups/t1/duplicates/t2/dismiss");
  expect(calls.some((call) => call.url.endsWith("/decision"))).toBe(false);
  expect(within(list).getAllByText(/^Possible duplicate$/)).toHaveLength(1);
  expect(within(list).getByText("Ada Obi", { selector: "p" })).toBeInTheDocument();

  fireEvent.click(within(list).getByRole("button", { name: "Show Chi Eze" }));
  const pool = await screen.findByRole("region", { name: "In your pool" });
  await waitFor(() => expect(document.activeElement?.id).toBe("signup-t3"));
  expect(within(pool).getByText("Dee Uko", { selector: "p" })).toBeInTheDocument();
  expect(within(pool).getByText("Chi Eze", { selector: "p" })).toBeInTheDocument();
  expect(scroll).toHaveBeenCalled();
});
