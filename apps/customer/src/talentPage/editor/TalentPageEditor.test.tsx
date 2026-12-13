import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import App from "../../App";
import api from "@stechad/platform-client/apiService";

// An in-memory backend for one organization: its session, product catalog and talent page admin API.
type Call = { url: string; method: string; body: Record<string, unknown> };
let calls: Call[], features: string[], role: string, permissions: string[], conflict: boolean, state: Record<string, unknown>;
const draft = () => ({ theme: "clean", accent: "#2563eb", logo_file_id: null, sections: [
  { id: "hero", type: "hero", enabled: true, title: "Work with Kora Studio", body: "Join us.", image_file_id: null },
  { id: "about", type: "about", enabled: true, title: "About us", body: "We build things." },
  { id: "signup", type: "signup", enabled: true, title: "Join our talent pool", body: "" },
] });
const admin = (over: Record<string, unknown> = {}) => ({ organization: { organization_id: "a", name: "Kora Studio", slug: "kora" }, draft: draft(), revision: 3, published: false, published_at: null, has_unpublished_changes: false, settings: { approval_required: true, hide_from_search: false }, versions: [], ...over });
beforeEach(() => {
  calls = []; features = ["hr.recruitment", "hr.talent_page"]; role = "owner"; permissions = []; conflict = false; state = admin();
  window.history.replaceState({}, "", "/organization/talent-page"); sessionStorage.clear(); localStorage.clear(); api.setToken("owner"); api.setOrganization("a");
  api.api.defaults.adapter = async (config) => {
    const url = "/" + (config.url || "").replace(/^\/+/, ""), method = (config.method || "get").toUpperCase(), body = config.data && typeof config.data === "string" ? JSON.parse(config.data) : {};
    calls.push({ url, method, body });
    const fail = (status: number, code: string, message: string) => Promise.reject(Object.assign(new Error(message), { config, response: { status, data: { success: false, code, message } } }));
    let data: unknown;
    if (url === "/auth/me") data = { user: { user_id: "u1", first_name: "Samira", email: "owner@example.test", role: null, effective_permissions: permissions }, organizations: [{ organization_id: "a", name: "Kora Studio", membership_role: role }], active_organization_id: "a", features };
    else if (url === "/organizations/a/products") data = { products: [{ product_key: "hr", name: "HR", status: "available", activation: { status: "active" }, can_access: false }], can_manage: role === "owner" };
    else if (url === "/organizations/a/join-requests") data = { requests: [] };
    else if (url === "/organizations/a/talent-page/media") data = { files: [] };
    else if (url === "/organizations/a/talent-page" && method === "GET") data = state;
    else if (url === "/organizations/a/talent-page/draft") {
      if (conflict) return fail(409, "TALENT_PAGE_CONFLICT", "Someone else saved this page. Reload to see their changes.");
      state = { ...state, draft: body.content, revision: (state.revision as number) + 1, has_unpublished_changes: Boolean(state.published) }; data = state;
    } else if (url === "/organizations/a/talent-page/publish") { state = { ...state, published: true, published_at: "2026-12-13T12:00:00Z", has_unpublished_changes: false, versions: [{ version_id: "v1", published_at: "2026-12-13T12:00:00Z", published_by: "Samira" }] }; data = state; }
    else if (url === "/public/talent-pages/kora") data = { organization: { name: "Kora Studio", slug: "kora" }, roles: [], hide_from_search: false, published_at: "2026-12-13T12:00:00Z", content: { ...draft(), logo_url: null } };
    else throw new Error(`Unexpected request ${method} ${url}`);
    return { config, data: { success: true, data }, status: 200, statusText: "OK", headers: {} };
  };
});

it("edits a section, saves the draft and publishes it, saving with the revision it loaded", async () => {
  render(<App />);
  const heading = await screen.findByLabelText("Heading");
  expect(heading).toHaveValue("Work with Kora Studio");
  expect(screen.getByText(/Not published/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Save draft" })).toBeDisabled();
  fireEvent.change(heading, { target: { value: "Build with Kora" } });
  // The preview follows the draft as it's typed.
  expect(screen.getByText("Build with Kora", { selector: "h1" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
  expect(await screen.findByText("Draft saved. Publish to update the live page.")).toBeInTheDocument();
  const save = calls.find((call) => call.url.endsWith("/draft"))!;
  expect(save.method).toBe("PUT");
  expect(save.body.revision).toBe(3);
  expect((save.body.content as ReturnType<typeof draft>).sections[0].title).toBe("Build with Kora");
  fireEvent.click(screen.getByRole("button", { name: "Publish" }));
  expect(await screen.findByText("Published. Your page is live.")).toBeInTheDocument();
  expect(calls.find((call) => call.url.endsWith("/publish"))?.body).toEqual({ revision: 4 });
  expect(screen.getByRole("link", { name: /View live page/ })).toHaveAttribute("href", "/talent/kora");
});

it("tells the editor when someone else saved first and reloads their version", async () => {
  conflict = true;
  render(<App />);
  fireEvent.change(await screen.findByLabelText("Heading"), { target: { value: "Mine" } });
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Someone else saved this page");
  conflict = false;
  fireEvent.click(screen.getByRole("button", { name: "Reload" }));
  await waitFor(() => expect(screen.getByLabelText("Heading")).toHaveValue("Work with Kora Studio"));
});

it("adds a section before sign-up and blocks saving a section without a heading", async () => {
  render(<App />);
  await screen.findByLabelText("Heading");
  const parts = screen.getByRole("navigation", { name: "Talent page parts" });
  fireEvent.click(within(parts).getByRole("button", { name: "Add section" }));
  fireEvent.click(within(parts).getByRole("button", { name: "Questions" }));
  expect(screen.getByLabelText("Heading")).toHaveValue("Questions");
  fireEvent.change(screen.getByLabelText("Heading"), { target: { value: " " } });
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Questions (section 3) needs a heading");
  expect(calls.some((call) => call.url.endsWith("/draft"))).toBe(false);
});

it("remembers each person's layout choice and edits by clicking the preview in click-to-edit", async () => {
  const { unmount } = render(<App />);
  await screen.findByLabelText("Heading");
  fireEvent.click(screen.getByRole("button", { name: "Click to edit" }));
  expect(localStorage.getItem("stechad.talent-editor-layout.u1")).toBe("click");
  fireEvent.click(document.querySelector('[data-section="about"]')!);
  expect(screen.getByLabelText("Heading")).toHaveValue("About us");
  unmount();
  render(<App />);
  await screen.findByLabelText("Heading");
  expect(screen.getByRole("button", { name: "Click to edit" })).toHaveAttribute("aria-pressed", "true");
});

it("hides the editor and its link from organizations whose plan lacks the talent page", async () => {
  features = ["hr.recruitment"];
  render(<App />);
  await waitFor(() => expect(window.location.pathname).not.toBe("/organization/talent-page"));
  expect(screen.queryByRole("link", { name: "Talent page" })).not.toBeInTheDocument();
  expect(calls.some((call) => call.url.includes("talent-page"))).toBe(false);
});

it("lets an HR role with the manage permission edit, but not a plain member", async () => {
  role = "member"; permissions = ["hr.talent_page.manage"];
  const { unmount } = render(<App />);
  expect(await screen.findByLabelText("Heading")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Talent page" })).toHaveAttribute("href", "/organization/talent-page");
  unmount();
  permissions = []; calls = []; window.history.replaceState({}, "", "/organization/talent-page");
  render(<App />);
  await waitFor(() => expect(window.location.pathname).not.toBe("/organization/talent-page"));
  expect(calls.some((call) => call.url.includes("talent-page"))).toBe(false);
});
