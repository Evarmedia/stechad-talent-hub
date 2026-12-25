import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { InternalAxiosRequestConfig } from "axios";
import api from "@stechad/platform-client/apiService";
import { AuthProvider } from "../hooks/useAuthContext";
import OrganizationBoundary from "../components/OrganizationBoundary";
import { TalentJobScreen, TalentPageScreen } from "./TalentPageRoutes";
import PublicTalentPage from "./PublicTalentPage";
import RichText from "./RichText";
import type { Doc } from "./richDoc";
import type { PublicPage } from "./api";
import { readableAccent } from "./themes";

// A small in-memory backend: one published page, its open role, and a person who may join.
type Org = { organization_id: string; name: string; slug: string; membership_role: string; talent_pool: { status: string; interested_job_id: string | null; can_leave?: boolean } | null };
let server: { form?: object; design?: object; published: boolean; verified: boolean; organizations: Org[]; approval: boolean; calls: { method: string; url: string; organization?: string; form?: Record<string, string> }[] };
const page = (theme = "dark") => ({
  organization: { name: "Kora Studio", slug: "kora" }, hide_from_search: true, published_at: "2026-12-13T10:00:00Z",
  content: { theme, accent: "#2dd4bf", ...server.design, logo_url: null, sections: [
    { id: "hero", type: "hero", title: "Work with Kora Studio", body: "Join our **talent pool**.", image_url: null },
    { id: "roles", type: "roles", title: "Open roles" },
    { id: "signup", type: "signup", title: "Join our talent pool", body: "It takes two minutes.", ...(server.form ? { form: server.form } : {}) },
  ] },
  roles: [{ job_id: "job-1", title: "Site engineer", location: "Lagos", job_type: null, remote: true }],
});
beforeEach(() => {
  localStorage.clear(); sessionStorage.clear(); api.clearTokens(); api.setOrganization(null);
  server = { published: true, verified: true, organizations: [], approval: true, calls: [] };
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const url = String(config.url).replace(/^.*\/api\//, "").replace(/^\/+/, "");
    const method = String(config.method).toUpperCase();
    const form = config.data instanceof FormData ? Object.fromEntries([...config.data.entries()].map(([key, value]) => [key, typeof value === "string" ? value : "file"])) : undefined;
    server.calls.push({ method, url, organization: config.headers["X-Organization-Id"] as string | undefined, form });
    const notFound = () => Promise.reject(Object.assign(new Error("Not found"), { config, response: { status: 404, data: { code: "TALENT_PAGE_NOT_FOUND", message: "This page isn't available" } } }));
    let data: unknown;
    if (url === "public/talent-pages/kora") { if (!server.published) return notFound(); data = page(); }
    else if (url === "public/talent-pages/kora/jobs/job-1") data = { organization: { name: "Kora Studio", slug: "kora" }, job: { job_id: "job-1", title: "Site engineer", description: "Build things.", remote: true, location: "Lagos", skills_required: ["AutoCAD"] } };
    else if (url.startsWith("public/talent-pages/kora/invites/")) { if (!url.endsWith("/good-code-0123456789")) return notFound(); data = { email_hint: "t•••@example.test", expires_at: "2026-12-27T10:00:00Z" }; }
    else if (url === "public/talent-pages/kora/join") {
      const status = server.approval ? "pending" : "approved";
      server.organizations = [{ organization_id: "org-kora", name: "Kora Studio", slug: "kora", membership_role: "member", talent_pool: { status, interested_job_id: form?.job_id ?? null } }];
      data = { organization: { organization_id: "org-kora", name: "Kora Studio", slug: "kora" }, pool_status: status, interested_job_id: form?.job_id ?? null };
    } else if (url === "organizations/org-kora/talent-pool/leave") { server.organizations = []; data = { organization_id: "org-kora", left: true }; }
    else {
      const active = config.headers["X-Organization-Id"] as string | undefined;
      const role = server.organizations.find((org) => org.organization_id === active)?.talent_pool?.status === "approved" ? "talent" : null;
      data = { user: { user_id: "u1", email: "tal@example.test", first_name: "Tal", is_verified: server.verified, role }, organizations: server.organizations, active_organization_id: active || null };
    }
    return { config, data: { success: true, data }, status: 200, statusText: "OK", headers: {} };
  };
});
const show = (entry = "/talent/kora") => render(<MemoryRouter initialEntries={[entry]}><QueryClientProvider client={new QueryClient()}><AuthProvider><OrganizationBoundary><Routes>
  <Route path="/talent/:slug" element={<TalentPageScreen />} /><Route path="/talent/:slug/jobs/:jobId" element={<TalentJobScreen />} /><Route path="/dashboard" element={<h1>Portal</h1>} />
</Routes></OrganizationBoundary></AuthProvider></QueryClientProvider></MemoryRouter>);

it("shows the organization's published page in its theme, with its open roles, and keeps hidden pages out of search", async () => {
  show();
  expect(await screen.findByRole("heading", { level: 1, name: "Work with Kora Studio" })).toBeInTheDocument();
  expect(screen.getByText("talent pool", { selector: "strong" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Site engineer/ })).toHaveAttribute("href", "/talent/kora/jobs/job-1");
  expect(screen.getByText("Lagos · Remote")).toBeInTheDocument();
  await waitFor(() => expect(document.title).toBe("Join Kora Studio's talent pool"));
  expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute("content", "noindex");
  expect(screen.getByRole("button", { name: "Continue with Google" })).toBeInTheDocument();
  expect(server.calls.find((call) => call.url === "public/talent-pages/kora")?.organization).toBeUndefined();
});

it("says a page that isn't published isn't available", async () => {
  server.published = false;
  show();
  expect(await screen.findByRole("heading", { name: "This page isn't available" })).toBeInTheDocument();
});

it("a signed-in person joins with consent and then waits for approval", async () => {
  api.setToken("existing"); show();
  const join = await screen.findByRole("button", { name: "Join Kora Studio's talent pool" });
  fireEvent.change(screen.getByLabelText("Main skill or role"), { target: { value: "Welding" } });
  fireEvent.click(join);
  expect(await screen.findByText("Tick the box to share your details with Kora Studio")).toBeInTheDocument();
  expect(server.calls.some((call) => call.url.endsWith("/join"))).toBe(false);
  fireEvent.click(screen.getByLabelText(/I agree to share my profile and CV with/));
  fireEvent.change(screen.getByLabelText("City (optional)"), { target: { value: "Ibadan" } });
  fireEvent.click(join);
  expect(await screen.findByText("Waiting for Kora Studio to approve you")).toBeInTheDocument();
  expect(server.calls.find((call) => call.url.endsWith("/join"))?.form).toEqual({ consent: "true", specialization: "Welding", city: "Ibadan" });
});

it("a CV must be a PDF of up to 5 MB", async () => {
  api.setToken("existing"); show();
  const input = await screen.findByLabelText("CV (optional)");
  fireEvent.change(input, { target: { files: [new File(["x"], "cv.docx")] } });
  expect(screen.getByRole("alert")).toHaveTextContent("Upload your CV as a PDF");
});

it("someone who hasn't verified their email is asked for the code first", async () => {
  server.verified = false; api.setToken("existing"); show();
  expect(await screen.findByLabelText("Verification code")).toBeInTheDocument();
  expect(screen.queryByLabelText("Main skill or role")).not.toBeInTheDocument();
});

it("the job page asks people to join to apply, and remembers the role", async () => {
  server.approval = false; api.setToken("existing"); show("/talent/kora/jobs/job-1");
  expect(await screen.findByRole("heading", { level: 1, name: "Site engineer" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Join the talent pool to apply" })).toBeInTheDocument();
  expect(screen.getByText("AutoCAD")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Main skill or role"), { target: { value: "Civil engineer" } });
  fireEvent.click(screen.getByLabelText(/I agree to share my profile and CV with/));
  fireEvent.click(screen.getByRole("button", { name: "Join Kora Studio's talent pool" }));
  expect(await screen.findByText("You're in Kora Studio's talent pool")).toBeInTheDocument();
  expect(server.calls.find((call) => call.url.endsWith("/join"))?.form?.job_id).toBe("job-1");
});

it("pending talent elsewhere in the app see that they are waiting, not an organization picker", async () => {
  server.organizations = [{ organization_id: "org-kora", name: "Kora Studio", slug: "kora", membership_role: "member", talent_pool: { status: "pending", interested_job_id: null } }];
  api.setToken("existing"); api.setOrganization("org-kora");
  render(<MemoryRouter initialEntries={["/dashboard"]}><QueryClientProvider client={new QueryClient()}><AuthProvider><OrganizationBoundary><Routes><Route path="/dashboard" element={<h1>Portal</h1>} /></Routes></OrganizationBoundary></AuthProvider></QueryClientProvider></MemoryRouter>);
  expect(await screen.findByRole("heading", { name: "Waiting for Kora Studio to approve you" })).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Portal" })).not.toBeInTheDocument();
  await waitFor(() => expect(document.title).toBe("Waiting for approval | STECHAD"));
});

it("waiting talent can leave the pool after confirming, and the organization goes away", async () => {
  server.organizations = [{ organization_id: "org-kora", name: "Kora Studio", slug: "kora", membership_role: "member", talent_pool: { status: "pending", interested_job_id: null, can_leave: true } }];
  api.setToken("existing"); api.setOrganization("org-kora");
  render(<MemoryRouter initialEntries={["/dashboard"]}><QueryClientProvider client={new QueryClient()}><AuthProvider><OrganizationBoundary><Routes><Route path="/dashboard" element={<h1>Portal</h1>} /></Routes></OrganizationBoundary></AuthProvider></QueryClientProvider></MemoryRouter>);
  fireEvent.click(await screen.findByRole("button", { name: "Leave Kora Studio's talent pool" }));
  const dialog = await screen.findByRole("alertdialog");
  expect(dialog).toHaveTextContent("your CV is deleted");
  expect(server.calls.some((call) => call.url.endsWith("/leave"))).toBe(false);
  fireEvent.click(within(dialog).getByRole("button", { name: "Leave talent pool" }));
  await waitFor(() => expect(screen.queryByRole("heading", { name: "Waiting for Kora Studio to approve you" })).not.toBeInTheDocument());
  expect(server.calls.find((call) => call.url.endsWith("/leave"))).toMatchObject({ method: "POST", url: "organizations/org-kora/talent-pool/leave" });
});

it("page text is shown as text: only https, http and mailto links become links", () => {
  render(<RichText text={"<b>hi</b> [ok](https://example.test) [bad](javascript:alert(1))\n\n- one\n- two"} />);
  expect(screen.getByText(/<b>hi<\/b>/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "ok" })).toHaveAttribute("href", "https://example.test");
  expect(screen.queryByRole("link", { name: "bad" })).not.toBeInTheDocument();
  expect(screen.getAllByRole("listitem")).toHaveLength(2);
});

it("an accent that is hard to read on the theme's ground is adjusted until it reads", () => {
  expect(readableAccent("#fde047", "#ffffff").adjusted).toBe(true);
  expect(readableAccent("#2563eb", "#ffffff")).toEqual({ value: "#2563eb", adjusted: false });
});

it("the Warm theme's hero without a photo writes in the colour that reads on the accent", async () => {
  server.design = { theme: "warm", accent: "#2563eb" };
  show();
  const words = await screen.findByText("talent pool", { selector: "strong" });
  expect(words.closest("[style*=color]")).toHaveStyle({ color: "#ffffff" });
});

it("tells someone who opened an invite link which address joins straight away, and says when the link no longer works", async () => {
  show("/talent/kora?invite=good-code-0123456789");
  expect(await screen.findByText("Kora Studio invited you.")).toBeInTheDocument();
  expect(screen.getByText(/t•••@example\.test/)).toBeInTheDocument();
  expect(server.calls.some((call) => call.url === "public/talent-pages/kora/invites/good-code-0123456789")).toBe(true);
  expect(screen.getByRole("button", { name: "Continue with Google" })).toBeInTheDocument();
});

it("says an expired or cancelled invite link no longer works, and still lets the person join", async () => {
  show("/talent/kora?invite=old-code-0123456789");
  expect(await screen.findByText(/This invite link has expired or was cancelled/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Continue with Google" })).toBeInTheDocument();
});

it("draws rich text as elements, with theme colours by reference, and rechecks its links", () => {
  const words = (text: string, ...marks: object[]) => ({ type: "text", text, marks });
  const body = { type: "doc", content: [
    { type: "paragraph", attrs: { size: "xl", align: "center" }, content: [words("<b>loud</b>", { type: "color", attrs: { color: "accent" } }, { type: "strike" }), { type: "hardBreak" }, words("mark", { type: "highlight", attrs: { color: "#fde047" } })] },
    { type: "orderedList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [words("our ", { type: "link", attrs: { href: "https://ok.test" } }), words("site", { type: "bold" }, { type: "link", attrs: { href: "https://ok.test" } }), words("bad", { type: "link", attrs: { href: "javascript:alert(1)" } })] }] }] },
  ] } as Doc;
  const title = { type: "doc", content: [{ type: "paragraph", attrs: { size: "2xl" }, content: [words("Rich", { type: "italic" })] }] } as Doc;
  const base = page() as PublicPage;
  const { container } = render(<MemoryRouter><PublicTalentPage signup={null} page={{ ...base, content: { ...base.content, sections: [{ id: "hero", type: "hero", title: "Rich", title_rich: title, body: "", body_rich: body }] } }} /></MemoryRouter>);
  expect(screen.getByRole("heading", { level: 1, name: "Rich" }).querySelector(".tp-size-2xl em")).toHaveTextContent("Rich");
  expect(screen.getByText("<b>loud</b>").closest("span")).toHaveStyle({ color: "var(--tp-theme-accent)" });
  expect(screen.getByText("<b>loud</b>").closest("p")).toHaveClass("tp-size-xl");
  expect(screen.getByRole("link", { name: "our site" })).toHaveAttribute("href", "https://ok.test");
  expect(container.innerHTML).not.toContain("javascript:");
  expect(container.querySelector("ol li")).toHaveTextContent("our sitebad");
  expect(container.querySelector("[data-text], [contenteditable]")).toBeNull();
});

it("draws section, picture, button and card styles, and nothing at all for the ones left out", () => {
  const base = page("clean") as PublicPage, items = [{ title: "One", text: "First" }, { title: "Two", text: "Second" }];
  const draw = (sections: PublicPage["content"]["sections"]) => render(<MemoryRouter><PublicTalentPage signup={null} page={{ ...base, content: { ...base.content, accent: "#2563eb", sections } }} /></MemoryRouter>).container;
  const plain = draw([{ id: "hero", type: "hero", title: "Hello", image_url: "/team.jpg" }, { id: "why", type: "why", title: "Why", items }, { id: "roles", type: "roles", title: "Open roles" }]);
  expect(plain.querySelector("#roles")!.parentElement!.querySelectorAll("[aria-hidden], [data-part]")).toHaveLength(0);
  expect(within(plain).getByRole("img", { name: "Kora Studio at work" })).toBeInTheDocument();
  const styled = draw([
    { id: "hero", type: "hero", title: "Hello", image_url: "/team.jpg", image_style: { alt: "Our team", radius: "round", focal: { x: 10, y: 20 } }, buttons: { primary: { label: "Send your CV", color: "#111827" }, secondary: { hidden: true } }, style: { background: { kind: "color", color: "#111827" }, divider: "curve" } },
    { id: "why", type: "why", title: "Why", items, cards: { columns: 4, background: "#ffffff" }, style: { background: { kind: "image", image_url: "/yard.jpg", overlay: "ink", overlay_opacity: 70, focal: { x: 0, y: 100 } } } },
    { id: "roles", type: "roles", title: "Open roles" },
  ]), [hero, why] = styled.querySelectorAll<HTMLElement>("section"), inside = within(styled);
  expect(hero).toHaveStyle({ background: "#111827", color: "#ffffff" });
  expect(inside.getByRole("img", { name: "Our team" })).toHaveStyle({ borderRadius: "28px", objectPosition: "10% 20%" });
  expect(inside.getByRole("link", { name: "Send your CV" })).toHaveStyle({ "--tp-button": "#111827", "--tp-on-button": "#ffffff" });
  expect(inside.queryByRole("link", { name: "See open roles" })).not.toBeInTheDocument();
  // The curve of the section above is cut into the picture that fills this one.
  const backdrop = why.querySelector<HTMLElement>("[aria-hidden]")!;
  expect([backdrop.style.top, backdrop.querySelector("img")!.style.objectPosition, backdrop.querySelector("span")!.style.opacity]).toEqual(["-40px", "0% 100%", "0.7"]);
  expect(inside.getByText("Second").closest(".grid")).toHaveClass("md:grid-cols-4");
  expect(why).toHaveStyle({ color: "#ffffff" });
  expect(inside.getByText("One").parentElement).toHaveStyle({ background: "#ffffff", color: "#0f172a" });
});

it("gives the sign-up form its own colours, on the page and on a job's page", async () => {
  server.form = { background: "#14213d", button_color: "#fca311", radius: "square" };
  const look = { background: "#14213d", color: "#e6edf3", "--tp-button": "#fca311", "--tp-on-button": "#0b0f14", "--tp-field-radius": "0px", "--tp-bg": "#14213d" };
  const { unmount } = show();
  expect((await screen.findByRole("button", { name: "Continue with Google" })).closest("[style*='--tp-bg: #14213d']")).toHaveStyle(look);
  unmount();
  show("/talent/kora/jobs/job-1");
  expect(await screen.findByRole("complementary", { name: "Join the talent pool to apply" })).toHaveStyle(look);
});

it("carries the page's fonts, text size, corners and brand colours to the page, its form and a job's page", async () => {
  server.design = { palette: [{ id: "sun", name: "Sun", color: "#fca311" }], page_style: { heading_font: "serif", body_font: "friendly", base_size: "l", radius: "square" } };
  server.form = { button_color: "brand:sun", radius: "round" };
  const root = () => document.querySelector<HTMLElement>(".tp")!, look = { "--tp-scale": "1.125", "--tp-pill": "0px", "--tp-field-radius": "0px", "--tp-theme-brand-sun": "#fca311" };
  const { unmount } = show();
  const title = await screen.findByRole("heading", { level: 1 });
  expect(root()).toHaveStyle(look); expect(root().style.fontFamily).toContain("TP Friendly"); expect(title.style.fontFamily).toContain("TP Serif");
  // The form names the brand colour, and its own corners win.
  expect((await screen.findByRole("button", { name: "Continue with Google" })).closest("[style*='--tp-button']")).toHaveStyle({ "--tp-button": "#fca311", "--tp-field-radius": "18px", borderRadius: "28px" });
  unmount();
  show("/talent/kora/jobs/job-1");
  expect(await screen.findByRole("complementary", { name: "Join the talent pool to apply" })).toHaveStyle({ "--tp-button": "#fca311" });
  expect(root()).toHaveStyle(look); expect(screen.getByRole("heading", { level: 1 }).style.fontFamily).toContain("TP Serif");
});

const drawPage = (sections: PublicPage["content"]["sections"], page_style?: PublicPage["content"]["page_style"]) => {
  const base = page("clean") as PublicPage;
  return render(<MemoryRouter><PublicTalentPage signup={null} page={{ ...base, content: { ...base.content, page_style, sections } }} /></MemoryRouter>).container;
};
const SECTIONS = [{ id: "hero", type: "hero", title: "Hello" }, { id: "about", type: "about", title: "About us", body: "Words" }, { id: "roles", type: "roles", title: "Open roles" }] as PublicPage["content"]["sections"];

it("draws a section's phone options for phones only, and never links to a section phones don't show", () => {
  const [hero, about, roles] = SECTIONS, link = (box: HTMLElement) => within(box).queryByRole("link", { name: "See open roles" });
  const plain = drawPage(SECTIONS);
  expect(plain.querySelectorAll("[data-phone-align], [data-content], [data-wait], [style*='--tp-phone'], section[class*='max-sm']")).toHaveLength(0);
  expect(link(plain)).not.toHaveClass("max-sm:hidden");
  const styled = drawPage([hero, { ...about, style: { spacing: "roomy", divider: "slant", phone: { size: "xl", align: "center", spacing: "compact" } } }, { ...roles, style: { phone: { hidden: true } } }]);
  const section = styled.querySelector<HTMLElement>('[data-section="about"]')!;
  expect(section).toHaveAttribute("data-phone-align", "center"); expect(section.style.getPropertyValue("--tp-phone")).toBe("1.25");
  expect(section.lastElementChild).toHaveClass("py-8", "sm:py-32");
  expect(styled.querySelector('[data-section="roles"]')).toHaveClass("max-sm:hidden"); expect(link(styled)).toHaveClass("max-sm:hidden");
  // Another section with the roles takes the link on phones.
  const again = drawPage([hero, { ...roles, style: { phone: { hidden: true } } }, { ...roles, id: "more" }]);
  expect(link(again)).not.toHaveClass("max-sm:hidden");
  expect([...again.querySelectorAll("#roles")].map((box) => box.closest("[data-section]")!.getAttribute("data-section"))).toEqual(["more"]);
});

// jsdom has no layout: a section is as far down as these say, and an observer reports when told to.
const below = (top: number) => vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) { return new DOMRect(0, this.closest('[data-section="hero"]') ? 0 : top, 100, 100); });
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
it("keeps an animated section waiting only until it is reached, and never the first screen", () => {
  const seen = new Map<Element, () => void>(), played = vi.fn();
  vi.stubGlobal("IntersectionObserver", class { constructor(private report: (entries: { isIntersecting: boolean }[]) => void) {} observe(box: Element) { seen.set(box, () => this.report([{ isIntersecting: true }])); } disconnect() {} });
  Object.assign(HTMLElement.prototype, { animate: played }); below(5000);
  const waiting = (box: HTMLElement) => [...box.querySelectorAll("[data-wait]")].map((content) => content.parentElement!.getAttribute("data-section"));
  try {
    const animated = drawPage([SECTIONS[0], SECTIONS[1], { ...SECTIONS[2], style: { animation: "none" } }], { animation: "slide" });
    expect(waiting(animated)).toEqual(["about"]);
    act(() => seen.get(animated.querySelector("[data-wait]")!)!());
    expect(waiting(animated)).toEqual([]); expect(played).toHaveBeenCalledTimes(1);
    expect(played.mock.calls[0][0]).toEqual([{ opacity: 0, transform: "translateY(24px)" }, { opacity: 1, transform: "none" }]);
    // Drawn again, as signing in does, it stays: only what nobody has reached yet still waits.
    expect(waiting(drawPage([SECTIONS[0], SECTIONS[1], { ...SECTIONS[1], id: "later" }], { animation: "slide" }))).toEqual(["later"]);
    // Without an animation nothing waits, and where the browser can't tell what is on screen nothing does either.
    expect(waiting(drawPage(SECTIONS))).toEqual([]);
    vi.stubGlobal("IntersectionObserver", undefined);
    expect(waiting(drawPage(SECTIONS, { animation: "fade" }))).toEqual([]);
  } finally { delete (HTMLElement.prototype as Partial<HTMLElement>).animate; }
});

// The new sections as a visitor gets them, or as the editor draws them.
const drawn = (sections: PublicPage["content"]["sections"], edit = false) => render(<MemoryRouter><PublicTalentPage page={{ ...page("clean"), content: { ...page("clean").content, sections } } as PublicPage} signup={null}
  edit={edit ? { picked: "", typing: false, onSectionClick: () => {}, live: () => null, hint: () => "Add a figure" } : undefined} /></MemoryRouter>).container;
const hero = { id: "hero", type: "hero", title: "Kora", body: "" } as const, signup = { id: "signup", type: "signup", title: "Join", body: "" } as const;

it("draws nothing for a section without anything in it, and shows the editor what to add", () => {
  const empty = [{ id: "s", type: "stats", title: "In numbers", items: [] }, { id: "t", type: "testimonials", title: "What people say", items: [] }, { id: "l", type: "logos", title: "Who we work with", items: [] }, { id: "g", type: "gallery", title: "Our work", items: [] }, { id: "v", type: "video", title: "See how we work", body: "Two minutes.", video_url: "", image_url: "/cover.jpg" }] satisfies PublicPage["content"]["sections"];
  // The ids React makes up differ from one drawing to the next.
  const html = (container: HTMLElement) => container.querySelector("main")!.innerHTML.replace(/:r\w+:/g, "");
  expect(html(drawn([hero, ...empty, signup]))).toBe(html(drawn([hero, signup])));
  const editor = drawn([hero, ...empty, signup], true);
  for (const text of ["In numbers", "No stats yet", "No testimonials yet", "No logos yet", "No pictures yet", "No video yet"]) expect(within(editor).getByText(text)).toBeInTheDocument();
});

it("marks up quotes, names logos and pictures, and links only to web addresses", () => {
  const container = drawn([hero, { id: "t", type: "testimonials", title: "What people say", items: [{ title: "Adaora Example", text: "They listened.", role: "Site manager", image_url: "/a.jpg" }, { title: "Tunde Sample", text: "Quick." }] },
    { id: "l", type: "logos", title: "Who we work with", items: [{ title: "Iroko", image_url: "/l.png", url: "https://example.com" }, { title: "Tumbi", image_url: "/m.png" }, { title: "Bad", image_url: "/n.png", url: "javascript:alert(1)" }, { title: "Gone", image_url: null }] },
    { id: "g", type: "gallery", title: "Our work", items: [{ title: "A crane", image_url: "/p.jpg" }, { title: "Gone too", image_url: null }] }, signup]);
  const [first, second] = [...container.querySelectorAll("figure")];
  expect(first.querySelector("blockquote")).toHaveTextContent(/^They listened\.$/);
  expect(first.querySelector("figcaption")).toHaveTextContent("Adaora ExampleSite manager");
  expect(first.querySelector("img")).toHaveAttribute("alt", "");
  expect(second.querySelector("img")).toBeNull();
  expect(within(container).getByRole("link", { name: "Iroko" })).toHaveAttribute("rel", "noopener noreferrer nofollow");
  expect(within(container).getByRole("img", { name: "Tumbi" }).closest("a")).toBeNull();
  expect(within(container).getByRole("img", { name: "Bad" }).closest("a")).toBeNull();
  // A picture that's gone leaves no hole for visitors.
  expect([...container.querySelectorAll("img")].map((image) => image.alt)).toEqual(["", "Iroko", "Tumbi", "Bad", "A crane"]);
  expect(container.querySelectorAll("li")).toHaveLength(6);
});

it("opens a gallery picture whole", () => {
  // jsdom has the element, not its methods.
  const showModal = vi.fn(function (this: HTMLDialogElement) { this.open = true; }), close = vi.fn(function (this: HTMLDialogElement) { this.open = false; this.dispatchEvent(new Event("close")); });
  Object.assign(HTMLDialogElement.prototype, { showModal, close });
  drawn([hero, { id: "g", type: "gallery", title: "Our work", items: [{ title: "A crane", image_url: "/p.jpg" }, { title: "A desk", image_url: "/q.jpg" }] }, signup]);
  fireEvent.click(screen.getByRole("button", { name: "A desk" }));
  const large = screen.getByRole("dialog", { name: "A desk" });
  expect(within(large).getByRole("img", { name: "A desk" })).toHaveAttribute("src", "/q.jpg");
  fireEvent.click(within(large).getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("asks nothing of a video site until someone presses play, and never in the editor", () => {
  const video = { id: "v", type: "video", title: "See how we work", body: "", video_url: "https://vimeo.com/123456789/abc123def4", image_url: null } as const;
  const container = drawn([hero, video, signup]);
  expect(container.innerHTML).not.toMatch(/vimeo|youtube|iframe/i);
  fireEvent.click(within(container).getByRole("button", { name: "Play video: See how we work" }));
  const player = within(container).getByTitle("See how we work");
  expect(player).toHaveAttribute("src", "https://player.vimeo.com/video/123456789?h=abc123def4&autoplay=1&dnt=1");
  expect(player).toHaveAttribute("referrerpolicy", "strict-origin-when-cross-origin");
  expect(player).toHaveAttribute("allow", "autoplay; encrypted-media; picture-in-picture");
  expect(player).toHaveFocus();
  const editor = drawn([hero, video, signup], true);
  expect(within(editor).queryByRole("button", { name: /^Play video/ })).toBeNull();
  fireEvent.click(within(editor).getByText("Play video"));
  expect(editor.querySelector("iframe")).toBeNull();
});

it("gives the call to action the hero's buttons, and only the ones that lead somewhere", () => {
  const cta = { id: "c", type: "cta", title: "Ready?", body: "", buttons: { primary: { label: "Send your CV" } } } as const, roles = { id: "r", type: "roles", title: "Open roles" } as const;
  const links = (container: HTMLElement) => [...container.querySelector('[data-section="c"]')!.querySelectorAll("a")].map((link) => [link.textContent, link.getAttribute("href"), link.className.includes("max-sm:hidden")]);
  expect(links(drawn([hero, cta, roles, signup]))).toEqual([["Send your CV", "#join", false], ["See open roles", "#roles", false]]);
  expect(links(drawn([hero, cta, signup]))).toEqual([["Send your CV", "#join", false]]);
  expect(links(drawn([hero, cta, { ...roles, style: { phone: { hidden: true } } }, signup]))[1]).toEqual(["See open roles", "#roles", true]);
});

// A blank section with everything in it, most of it unfinished, as the server sends it.
const week = { id: "week", type: "blank", rows: [
  { id: "r1", layout: "two", phone: "right_first", columns: [
    { id: "c1", elements: [{ id: "h1", type: "heading", title: "A week with us" }, { id: "t1", type: "text", text: "You start on site." }, { id: "b1", type: "button", label: "Ask us", target: { kind: "section", section_id: "faq" } }, { id: "b2", type: "button", label: "Our site", target: { kind: "url", href: "https://example.com" } }, { id: "b3", type: "button", label: "Write to us", target: { kind: "email", address: "jobs@kora.test" } }, { id: "b4", type: "button", label: "Lost", target: { kind: "section", section_id: "gone" } }] },
    { id: "c2", box: { background: "#0f172a", border: "line" }, elements: [{ id: "h2", type: "heading", title: "Pay", level: "small" }, { id: "t2", type: "text", text: "Every month.", phone_hidden: true }, { id: "i1", type: "icon", icon: "no-such-icon" }] }] },
  { id: "r2", layout: "three", columns: [{ id: "c3", box: { background: "accent" }, elements: [{ id: "t3", type: "text", text: "" }] }, { id: "c4", elements: [{ id: "p1", type: "picture", image_url: null }] }, { id: "c5", elements: [{ id: "v1", type: "video", video_url: "", image_url: "/cover.jpg" }] }] },
] } as PublicPage["content"]["sections"][number];
const faq: PublicPage["content"]["sections"][number] = { id: "faq", type: "faq", title: "Questions", items: [{ title: "When?", text: "Soon." }] };

it("draws a blank section's finished elements, named by its own heading, with buttons that lead somewhere", () => {
  const container = drawn([hero, week, faq, signup]), section = container.querySelector<HTMLElement>('[data-section="week"]')!, inside = within(section);
  expect(inside.getAllByRole("heading").map((heading) => [heading.tagName, heading.textContent])).toEqual([["H2", "A week with us"], ["H3", "Pay"]]);
  expect(within(container).getByRole("region", { name: "A week with us" })).toBe(section);
  expect(inside.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href"), link.getAttribute("rel")])).toEqual([["Ask us", "#section-faq", null], ["Our site", "https://example.com", "noopener noreferrer nofollow"], ["Write to us", "mailto:jobs@kora.test", null]]);
  expect(container.querySelector("#section-faq")).not.toBeNull();
  // One row is left: the other has nothing finished in it.
  expect(section.querySelectorAll(".grid")).toHaveLength(1); expect(section.innerHTML).not.toMatch(/cover\.jpg|Lost|Choose|Add an?/);
  expect(inside.getByText("Every month.").closest(".max-sm\\:hidden")).not.toBeNull();
  // A box's own background gives its words a colour that reads on it.
  expect(inside.getByText("Pay").closest<HTMLElement>("[style*='background']")!.style.getPropertyValue("--tp-ink")).not.toBe("");
});

it("draws nothing for a blank section without anything to show, and leaves the pages of others alone", () => {
  const html = (container: HTMLElement) => container.querySelector("main")!.innerHTML.replace(/:r\w+:/g, "");
  const before = html(drawn([hero, faq, signup]));
  expect(html(drawn([hero, { id: "week", type: "blank", rows: [] }, faq, signup]))).toBe(before);
  expect(html(drawn([hero, { ...week, rows: [week.rows![1]] }, faq, signup]))).toBe(before);
  // Without a heading it is no landmark without a name.
  expect(drawn([hero, { id: "week", type: "blank", rows: [{ id: "r", layout: "one", columns: [{ id: "c", elements: [{ id: "t", type: "text", text: "Only words" }] }] }] }, signup]).querySelector('[data-section="week"]')).not.toHaveAttribute("aria-labelledby");
});

it("takes a button off phones only, when phones don't show where it leads", () => {
  const link = (container: HTMLElement) => within(container).getByRole("link", { name: "Ask us" }).closest(".max-sm\\:hidden");
  expect(link(drawn([hero, week, faq, signup]))).toBeNull();
  expect(link(drawn([hero, week, { ...faq, style: { phone: { hidden: true } } }, signup]))).not.toBeNull();
});

it("loads and draws an icon a page uses", async () => {
  const container = drawn([hero, { id: "week", type: "blank", rows: [{ id: "r", layout: "one", columns: [{ id: "c", elements: [{ id: "i", type: "icon", icon: "clock", background: "ink" }, { id: "t", type: "text", text: "Fixed hours" }] }] }] }, signup]);
  await waitFor(() => expect(container.querySelector('[data-section="week"] svg.lucide-clock')).not.toBeNull());
  expect(container.querySelector('[data-section="week"] svg')!.closest("[aria-hidden]")).not.toBeNull();
});
