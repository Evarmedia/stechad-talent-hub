import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import App from "../../App";
import api from "@stechad/platform-client/apiService";

vi.mock("qrcode", () => ({ toString: async () => "<svg xmlns='http://www.w3.org/2000/svg'></svg>", toDataURL: async () => "data:image/png;base64,AAAA" }));

// An in-memory backend: a published talent page with one live invite and one expired invite.
type Row = { invite_id: string; email: string; status: string; sent_at: string; send_count: number; expires_at: string; responded_at: string | null; invited_by: string | null };
let calls: { url: string; method: string; body: Record<string, unknown> }[], invites: Row[], published: boolean, leftToday: number;
const invite = (invite_id: string, email: string, status = "pending"): Row => ({ invite_id, email, status, sent_at: "2026-12-12T10:00:00Z", send_count: 1, expires_at: "2026-12-26T10:00:00Z", responded_at: null, invited_by: "Samira" });
const limits = () => ({ per_send: 20, per_day: 100, sent_today: 100 - leftToday, left_today: leftToday });
beforeEach(() => {
  calls = []; published = true; leftToday = 98;
  invites = [invite("i1", "ada@example.test"), invite("i2", "bayo@example.test", "expired")];
  window.history.replaceState({}, "", "/organization/talent-page/share"); sessionStorage.clear(); localStorage.clear(); api.setToken("owner"); api.setOrganization("a");
  api.api.defaults.adapter = async (config) => {
    const url = "/" + (config.url || "").replace(/^\/+/, ""), method = (config.method || "get").toUpperCase(), body = config.data && typeof config.data === "string" ? JSON.parse(config.data) : {};
    calls.push({ url, method, body });
    let data: unknown;
    if (url === "/auth/me") data = { user: { user_id: "u1", first_name: "Samira", email: "owner@example.test", role: null, effective_permissions: [] }, organizations: [{ organization_id: "a", name: "Kora Studio", membership_role: "owner" }], active_organization_id: "a", features: ["hr.talent_page"] };
    else if (url === "/organizations/a/products") data = { products: [{ product_key: "hr", name: "HR", status: "available", activation: { status: "active" }, can_access: false }], can_manage: true };
    else if (url === "/organizations/a/join-requests") data = { requests: [] };
    else if (url === "/organizations/a/talent-page/sign-ups/summary") data = { counts: { pending: 0, approved: 0, declined: 0, joined_last_30_days: 0 } };
    else if (url === "/organizations/a/talent-page") data = { organization: { organization_id: "a", name: "Kora Studio", slug: "kora" }, published, settings: { approval_required: true, hide_from_search: false } };
    else if (url === "/organizations/a/talent-page/invites" && method === "GET") data = { invites, next_offset: null, limits: limits() };
    else if (url === "/organizations/a/talent-page/invites") {
      const emails = body.emails as string[];
      const results = emails.map((email) => ({ email, outcome: email.includes("@") ? (email === "ada@example.test" ? "already_invited" : "sent") : "invalid" }));
      for (const row of results.filter((entry) => entry.outcome === "sent")) { invites.unshift(invite(`n${invites.length}`, row.email)); leftToday -= 1; }
      data = { results, limits: limits() };
    } else if (url === "/organizations/a/talent-page/invites/i2/resend") { invites[1] = { ...invites[1], status: "pending", send_count: 2 }; leftToday -= 1; data = { invite: invites[1], limits: limits() }; }
    else if (url === "/organizations/a/talent-page/invites/i1/revoke") { invites[0] = { ...invites[0], status: "revoked" }; data = { invite: invites[0] }; }
    else throw new Error(`Unexpected request ${method} ${url}`);
    return { config, data: { success: true, data }, status: 200, statusText: "OK", headers: {} };
  };
});

it("shows the page link with copy and a QR code to download, and sends invites with a reason for every address skipped", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.assign(navigator, { clipboard: { writeText } });
  render(<App />);
  expect(await screen.findByRole("link", { name: "Share" })).toHaveAttribute("aria-current", "page");
  const link = await screen.findByLabelText("Page link");
  expect(link).toHaveValue(`${window.location.origin}/talent/kora`);
  fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
  expect(await screen.findByText("Link copied.")).toBeInTheDocument();
  expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/talent/kora`);
  expect(await screen.findByRole("img", { name: `QR code for ${window.location.origin}/talent/kora` })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Download PNG" })).toBeEnabled();

  const box = screen.getByLabelText("Email addresses");
  fireEvent.change(box, { target: { value: "new@example.test, ada@example.test\nnot-an-email" } });
  expect(screen.getByText(/3 of 20 · 98 of 100 left today/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Send 3 invites" }));
  const notice = await screen.findByText(/Sent 1 invite\. We skipped:/);
  const status = notice.closest("[role=status]") as HTMLElement;
  expect(status).toHaveTextContent("ada@example.test: already invited");
  expect(status).toHaveTextContent("not-an-email: not an email address");
  expect(calls.find((call) => call.url === "/organizations/a/talent-page/invites" && call.method === "POST")?.body).toEqual({ emails: ["new@example.test", "ada@example.test", "not-an-email"] });
  expect(box).toHaveValue("not-an-email");
  const list = screen.getByRole("region", { name: "Invites" });
  expect(await within(list).findByText("new@example.test")).toBeInTheDocument();
});

it("resends an expired invite, cancels a live one after confirming, and asks to publish first when the page is offline", async () => {
  render(<App />);
  const list = await screen.findByRole("region", { name: "Invites" });
  expect(await within(list).findByText("Expired")).toBeInTheDocument();
  expect(within(list).queryByRole("button", { name: "Cancel invite to bayo@example.test" })).not.toBeInTheDocument();
  fireEvent.click(within(list).getByRole("button", { name: "Resend to bayo@example.test" }));
  expect(await screen.findByText(/We sent bayo@example.test a new link/)).toBeInTheDocument();
  expect(within(list).getByText(/^Sent .+ \(2 times\) · by Samira · works until .+2026$/)).toBeInTheDocument();

  fireEvent.click(within(list).getByRole("button", { name: "Cancel invite to ada@example.test" }));
  const dialog = await screen.findByRole("alertdialog");
  expect(calls.some((call) => call.url.endsWith("/i1/revoke"))).toBe(false);
  fireEvent.click(within(dialog).getByRole("button", { name: "Cancel invite" }));
  expect(await screen.findByText(/The invite to ada@example.test is cancelled/)).toBeInTheDocument();
  await waitFor(() => expect(within(list).getByText("Cancelled")).toBeInTheDocument());
});

it("asks to publish the page before sharing it", async () => {
  published = false;
  render(<App />);
  expect(await screen.findByRole("heading", { name: "Publish your page to share it" })).toBeInTheDocument();
  expect(screen.queryByLabelText("Email addresses")).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Go to the page editor" })).toHaveAttribute("href", "/organization/talent-page");
});
