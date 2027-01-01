import { useEffect, useLayoutEffect, useState } from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Editor } from "@tiptap/core";
import { beforeAll, beforeEach, expect, it } from "vitest";
import App from "../../App";
import api from "@stechad/platform-client/apiService";
import { literalDoc, plainText } from "../richDoc";
import { themeColors, THEMES } from "../themes";
import type { Draft, DraftSection } from "./model";
import RichEditor from "./RichEditor";

// An in-memory backend for one organization: its session, product catalog and talent page admin API.
type Call = { url: string; method: string; body: Record<string, unknown> };
let calls: Call[], features: string[], role: string, permissions: string[], conflict: boolean, state: Record<string, unknown>;
const draft = () => ({ theme: "clean", accent: "#2563eb", logo_file_id: null, sections: [
  { id: "hero", type: "hero", enabled: true, title: "Work with Kora Studio", body: "Join us.", image_file_id: null },
  { id: "about", type: "about", enabled: true, title: "About us", body: "We build things." },
  { id: "signup", type: "signup", enabled: true, title: "Join our talent pool", body: "" },
] });
// The editor loads on demand; have it ready so the first test doesn't race the import.
beforeAll(async () => { await import("./TalentPageEditor"); });
// jsdom draws nothing, so give the text library the measurements it asks for.
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect = () => new DOMRect();
document.elementFromPoint = () => null;
// Tiptap keeps its editor on the element: typing goes through it, as a real keystroke's change would.
const editorOf = (field: HTMLElement) => (field as HTMLElement & { editor: Editor }).editor;
const type = (field: HTMLElement, text: string) => act(() => { const editor = editorOf(field); editor.view.dispatch(editor.state.tr.insertText(text)); });
const replace = (field: HTMLElement, text: string) => act(() => { const editor = editorOf(field); editor.view.dispatch(editor.state.tr.insertText(text, 1, editor.state.doc.content.size - 1)); });
const savedPage = () => calls.filter((call) => call.url.endsWith("/draft")).pop()!.body.content as Draft;
const saved = () => savedPage().sections;
const save = async () => { fireEvent.click(screen.getByRole("button", { name: "Save draft" })); await screen.findByText("Draft saved. Publish to update the live page."); };
const addSection = (name: string) => {
  fireEvent.click(screen.getByRole("button", { name: "Add section" }));
  fireEvent.click(within(screen.getByRole("dialog", { name: "Choose a section to add" })).getByRole("button", { name: new RegExp(`^${name}`) }));
};
const status = () => screen.getByText(/\/talent\/kora/).textContent;
const admin = (over: Record<string, unknown> = {}) => ({ organization: { organization_id: "a", name: "Kora Studio", slug: "kora" }, draft: draft(), revision: 3, published: false, published_at: null, has_unpublished_changes: false, settings: { approval_required: true, hide_from_search: false }, versions: [], ...over });
beforeEach(() => {
  window.innerWidth = 1440; calls = []; features = ["hr.recruitment", "hr.talent_page"]; role = "owner"; permissions = []; conflict = false; state = admin();
  window.history.replaceState({}, "", "/organization/talent-page"); sessionStorage.clear(); localStorage.clear(); api.setToken("owner"); api.setOrganization("a");
  api.api.defaults.adapter = async (config) => {
    const url = "/" + (config.url || "").replace(/^\/+/, ""), method = (config.method || "get").toUpperCase(), body = config.data && typeof config.data === "string" ? JSON.parse(config.data) : {};
    calls.push({ url, method, body });
    const fail = (status: number, code: string, message: string) => Promise.reject(Object.assign(new Error(message), { config, response: { status, data: { success: false, code, message } } }));
    let data: unknown;
    if (url === "/auth/me") data = { user: { user_id: "u1", first_name: "Samira", email: "owner@example.test", role: null, effective_permissions: permissions }, organizations: [{ organization_id: "a", name: "Kora Studio", membership_role: role }], active_organization_id: "a", features };
    else if (url === "/organizations/a/products") data = { products: [{ product_key: "hr", name: "HR", status: "available", activation: { status: "active" }, can_access: false }], can_manage: role === "owner" };
    else if (url === "/organizations/a/join-requests") data = { requests: [] };
    else if (url === "/organizations/a/talent-page/media") data = { files: [{ file_id: "f1", url: "/f1.jpg", created_at: "2026-12-13T12:00:00Z" }] };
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
  expect(heading).toHaveTextContent("Work with Kora Studio");
  expect(screen.getByText(/Not published/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Save draft" })).toBeDisabled();
  replace(heading, "Build with Kora");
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
  replace(await screen.findByLabelText("Heading"), "Mine");
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Someone else saved this page");
  conflict = false;
  fireEvent.click(screen.getByRole("button", { name: "Reload" }));
  await waitFor(() => expect(screen.getByLabelText("Heading")).toHaveTextContent("Work with Kora Studio"));
  expect(screen.getByRole("button", { name: "Undo" })).toBeDisabled();
});

it("adds a section before sign-up and blocks saving a section without a heading", async () => {
  render(<App />);
  await screen.findByLabelText("Heading");
  addSection("Questions");
  expect(screen.getByLabelText("Heading")).toHaveTextContent("Questions");
  replace(screen.getByLabelText("Heading"), " ");
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Questions (section 3) needs a heading");
  expect(calls.some((call) => call.url.endsWith("/draft"))).toBe(false);
});

it("edits a text in place on the page, and clicking it alone changes nothing", async () => {
  render(<App />);
  await screen.findByLabelText("Heading");
  fireEvent.click(document.querySelector('[data-text="about.body"]')!);
  const live = await screen.findByLabelText("Text, on the page");
  expect(document.querySelector('[data-text="about.body"]')).toContainElement(live);
  expect(screen.getByRole("complementary", { name: "Edit About us" })).toBeInTheDocument();
  expect(status()).not.toMatch(/Unsaved/);
  expect(screen.getByRole("button", { name: "Save draft" })).toBeDisabled();
  type(live, "Really. ");
  expect(status()).toMatch(/Unsaved/);
  // The same text in the panel follows.
  expect(screen.getByLabelText("Text")).toHaveTextContent("Really.");
  fireEvent.keyDown(live, { key: "Escape" });
  expect(screen.queryByLabelText("Text, on the page")).not.toBeInTheDocument();
  await save();
  expect(saved()[1]).toMatchObject({ title: "About us", body: expect.stringContaining("Really."), body_rich: { type: "doc" } });
  expect(saved()[0]).toEqual(draft().sections[0]);
});

it("offers only the styles a text allows and stores them in the page's format", async () => {
  render(<App />);
  const heading = await screen.findByLabelText("Heading");
  act(() => { editorOf(heading).commands.setTextSelection({ from: 11, to: 15 }); });
  fireEvent.focus(heading);
  const bar = within(await screen.findByRole("toolbar"));
  for (const name of ["Link", "Bulleted list", "Numbered list"]) expect(bar.queryByRole("button", { name })).not.toBeInTheDocument();
  fireEvent.click(bar.getByRole("button", { name: "Bold" }));
  expect(bar.getByRole("button", { name: "Bold" })).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(bar.getByRole("button", { name: "Bigger text" }));
  fireEvent.click(bar.getByRole("button", { name: "Align centre" }));
  fireEvent.click(bar.getByRole("button", { name: "Text colour" }));
  fireEvent.click(await screen.findByRole("button", { name: "Accent" }));
  await save();
  expect(saved()[0].title_rich).toEqual({ type: "doc", content: [{ type: "paragraph", attrs: { size: "l", align: "center" }, content: [
    { type: "text", text: "Work with " }, { type: "text", text: "Kora", marks: [{ type: "color", attrs: { color: "accent" } }, { type: "bold" }] }, { type: "text", text: " Studio" }] }] });
});

it("warns about a colour that is hard to read and fixes it", async () => {
  render(<App />);
  const heading = await screen.findByLabelText("Heading");
  fireEvent.focus(heading);
  fireEvent.click(within(await screen.findByRole("toolbar")).getByRole("button", { name: "Text colour" }));
  fireEvent.change(await screen.findByLabelText("a custom colour as hex"), { target: { value: "#FDE047" } });
  expect(screen.getByText(/Hard to read here/)).toBeInTheDocument();
  // The section's options say so too, for when the picker is closed.
  expect(screen.getByText("Hard to read:").parentElement).toHaveTextContent("Words in the heading");
  fireEvent.click(within(screen.getByRole("dialog", { name: "Text colour" })).getByRole("button", { name: "Fix contrast" }));
  expect(screen.queryByText(/Hard to read/)).not.toBeInTheDocument();
  // With nothing selected, the whole heading took the colour.
  expect(editorOf(heading).getJSON().content![0].content).toHaveLength(1);
});

it("undoes and redoes every kind of change in one history that survives a save", async () => {
  render(<App />);
  const heading = await screen.findByLabelText("Heading");
  type(heading, "A"); type(heading, "B");
  fireEvent.click(screen.getByRole("button", { name: "Move About us up" }));
  await save();
  expect(status()).not.toMatch(/Unsaved/);
  const order = () => [...document.querySelectorAll("[data-section]")].map((row) => row.getAttribute("data-section"));
  expect(order()).toEqual(["about", "hero", "signup"]);
  fireEvent.keyDown(document.body, { key: "z", ctrlKey: true });
  expect(order()).toEqual(["hero", "about", "signup"]);
  expect(status()).toMatch(/Unsaved/);
  // Letters typed together go together.
  fireEvent.keyDown(heading, { key: "z", metaKey: true });
  expect(screen.getByLabelText("Heading")).toHaveTextContent("Work with Kora Studio");
  expect(screen.getByRole("button", { name: "Undo" })).toBeDisabled();
  fireEvent.keyDown(document.body, { key: "Z", ctrlKey: true, shiftKey: true });
  fireEvent.click(screen.getByRole("button", { name: "Redo" }));
  expect(order()).toEqual(["about", "hero", "signup"]);
  expect(status()).not.toMatch(/Unsaved/);
});

// The options that are open, and the actions of the picked section.
const opened = () => within(screen.getByRole("complementary")).getAllByRole("button", { expanded: true }).filter((button) => button.closest("[data-group]")).map((button) => button.textContent);
const action = async (name: string) => { fireEvent.keyDown(screen.getByRole("button", { name: /^Actions for/ }), { key: "Enter" }); fireEvent.click(await screen.findByRole("menuitem", { name })); };

it("opens the options of what is clicked, and stores a choice only while it differs from the theme's", async () => {
  render(<App />);
  await screen.findByLabelText("Heading");
  const part = (name: string) => document.querySelector(`[data-part="${name}"]`)!;
  fireEvent.click(document.querySelector('[data-section="about"]')!);
  expect(opened()).toEqual(["Background and text"]);
  fireEvent.click(part("form"));
  expect(opened()).toEqual(["Form"]);
  fireEvent.click(part("primary"));
  expect(opened()).toEqual(["Main button"]);
  expect(part("primary")).toHaveAttribute("data-picked", "true");
  // What the theme does already is shown as picked; picking it stores nothing.
  fireEvent.click(screen.getByRole("radio", { name: "Filled" }));
  expect(status()).not.toMatch(/Unsaved/);
  fireEvent.click(screen.getByRole("radio", { name: "Outline" }));
  fireEvent.click(screen.getByRole("radio", { name: "Square" }));
  fireEvent.click(screen.getByRole("radio", { name: "Filled" }));
  fireEvent.change(screen.getByLabelText("Wording"), { target: { value: "Send your CV" } });
  expect(part("primary")).toHaveTextContent("Send your CV");
  await save();
  expect(saved()).toEqual([{ ...draft().sections[0], buttons: { primary: { label: "Send your CV", shape: "square" } } }, ...draft().sections.slice(1)]);
  fireEvent.click(screen.getByRole("button", { name: "Reset styles to theme" }));
  await save();
  expect(saved()[0]).toMatchObject({ buttons: { primary: { label: "Send your CV" } } });
});

it("copies styles between sections, duplicates and drags them, and resets the page after asking", async () => {
  render(<App />);
  await screen.findByLabelText("Heading");
  const parts = within(screen.getByRole("navigation", { name: "Talent page parts" }));
  // From the panel alone, as with a keyboard.
  fireEvent.click(screen.getByRole("button", { name: "Spacing and edges" }));
  fireEvent.click(screen.getByRole("radio", { name: "Roomy" }));
  await action("Copy style");
  fireEvent.click(parts.getByRole("button", { name: "About us" }));
  await action("Paste style"); await action("Duplicate section");
  const rows = parts.getAllByRole("listitem");
  expect(rows.map((row) => row.querySelector("[aria-current], button")!.textContent)).toEqual(["Work with Kora StudioHero", "About us", "About us", "Join our talent poolSign-up"]);
  const dataTransfer = { setData: () => undefined };
  fireEvent.dragStart(rows[2], { dataTransfer }); fireEvent.dragOver(rows[0]); fireEvent.drop(rows[0]);
  await save();
  const ids = saved().map((section) => section.id);
  expect(ids).toEqual([expect.stringMatching(/^about-/), "hero", "about", "signup"]);
  expect(saved().map((section) => section.style)).toEqual([{ spacing: "roomy" }, { spacing: "roomy" }, { spacing: "roomy" }, undefined]);
  fireEvent.click(parts.getByRole("button", { name: "Design" }));
  fireEvent.click(screen.getByRole("button", { name: "Reset styles to theme" }));
  expect(status()).not.toMatch(/Unsaved/);
  fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Reset styles to theme" }));
  await save();
  expect(saved()).toEqual([{ ...draft().sections[1], id: ids[0] }, ...draft().sections]);
});

it("adds the colour being used to the brand colours, as one step", async () => {
  render(<App />);
  const heading = await screen.findByLabelText("Heading");
  fireEvent.focus(heading);
  fireEvent.click(within(await screen.findByRole("toolbar")).getByRole("button", { name: "Text colour" }));
  fireEvent.change(await screen.findByLabelText("a custom colour as hex"), { target: { value: "#7a1fa2" } });
  fireEvent.click(screen.getByText("Add to brand colours"));
  // Focus moves to the new swatch, which says its name and colour.
  const swatch = () => screen.queryByLabelText("Brand colour 1, #7a1fa2");
  expect(swatch()).toHaveAttribute("aria-pressed", "true"); expect(swatch()).toHaveFocus();
  fireEvent.click(screen.getByLabelText("Undo"));
  expect(swatch()).not.toBeInTheDocument();
  expect(editorOf(heading).getHTML()).toContain('data-color="#7a1fa2"');
  fireEvent.click(screen.getByLabelText("Redo"));
  await save();
  const [entry] = savedPage().palette!;
  expect(entry).toMatchObject({ name: "Brand colour 1", color: "#7a1fa2" });
  expect(JSON.stringify(saved()[0].title_rich)).toContain(`"color":"brand:${entry.id}"`);
});

it("renames and recolours a brand colour everywhere, and asks before removing one in use", async () => {
  const plum = { id: "plum", name: "Plum", color: "#7a1fa2" }, { sections } = draft();
  state = admin({ draft: { ...draft(), palette: [plum], sections: [{ ...sections[0], title_rich: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Work with Kora Studio", marks: [{ type: "color", attrs: { color: "brand:plum" } }] }] }] } }, ...sections.slice(1)] } });
  render(<App />);
  await screen.findByLabelText("Heading");
  const root = document.querySelector<HTMLElement>(".tp")!, drawn = () => root.style.getPropertyValue("--tp-theme-brand-plum"), undo = () => fireEvent.click(screen.getByLabelText("Undo"));
  expect(root.querySelector("h1 span")!.getAttribute("style")).toContain("var(--tp-theme-brand-plum)");
  fireEvent.click(within(screen.getByRole("navigation", { name: "Talent page parts" })).getByText("Design"));
  fireEvent.click(screen.getByText("Brand colours"));
  fireEvent.change(screen.getByLabelText("Name of brand colour 1"), { target: { value: " " } });
  fireEvent.click(screen.getByText("Save draft"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Every brand colour needs a name");
  fireEvent.change(screen.getByLabelText("Name of brand colour 1"), { target: { value: "Grape" } });
  // A drag in the browser's picker is one step, and every use follows it.
  const pick = screen.getByLabelText("Pick Grape");
  fireEvent.click(pick); fireEvent.change(pick, { target: { value: "#aa0000" } }); fireEvent.change(pick, { target: { value: "#bb0000" } });
  expect(drawn()).toBe("#bb0000");
  undo();
  expect(drawn()).toBe("#7a1fa2");
  fireEvent.click(screen.getByLabelText("Remove Grape"));
  const ask = await screen.findByRole("alertdialog", { name: "Remove Grape?" });
  expect(ask).toHaveTextContent("Work with Kora Studio: heading");
  fireEvent.click(within(ask).getByText("Remove colour"));
  await waitFor(() => expect(screen.getByText("Add colour")).toHaveFocus());
  await save();
  expect(savedPage()).not.toHaveProperty("palette");
  expect(JSON.stringify(saved()[0].title_rich)).toContain('"color":"#7a1fa2"');
  undo();
  expect(drawn()).toBe("#7a1fa2");
  // One that is used nowhere goes without a question.
  fireEvent.click(screen.getByText("Add colour"));
  expect(screen.getByLabelText("Name of brand colour 2")).toHaveFocus();
  fireEvent.click(screen.getByLabelText("Remove Brand colour 1"));
  expect(screen.queryByLabelText("Name of brand colour 2")).not.toBeInTheDocument();
  expect(screen.getByText("Add colour")).toHaveFocus();
});

it("styles the whole page, applies looks, and resets both without touching the brand colours", async () => {
  const palette = [{ id: "sun", name: "Sun", color: "#ffb300" }];
  state = admin({ draft: { ...draft(), palette } });
  render(<App />);
  await screen.findByLabelText("Heading");
  const root = document.querySelector<HTMLElement>(".tp")!, parts = within(screen.getByRole("navigation", { name: "Talent page parts" }));
  fireEvent.click(screen.getByLabelText("Dark look"));
  expect(screen.getByLabelText("Dark look")).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(parts.getByText("Design"));
  fireEvent.click(screen.getByText("Fonts"));
  fireEvent.click(within(screen.getByLabelText("Font pairs")).getByRole("button", { name: "Serif with Inter text" }));
  expect(root.querySelector<HTMLElement>("h1")!.style.fontFamily).toContain("TP Serif");
  fireEvent.click(within(screen.getByLabelText("Text font")).getByRole("radio", { name: "Theme" }));
  fireEvent.click(screen.getByText("Text size and corners"));
  fireEvent.click(screen.getByText("Large")); fireEvent.click(screen.getByText("Square"));
  expect(root.style.getPropertyValue("--tp-pill")).toBe("0px");
  await save();
  expect(savedPage()).toEqual({ ...draft(), palette, page_style: { heading_font: "serif", base_size: "l", radius: "square" }, sections: [{ ...draft().sections[0], style: { background: { kind: "color", color: "ink" } } }, ...draft().sections.slice(1)] });
  // The dark look stays dark on the dark theme, whose text colour is light, and comes back.
  fireEvent.click(screen.getByText("Dark"));
  await save();
  expect(saved()[0].style).toEqual({ background: { kind: "color", color: "line" } });
  fireEvent.click(screen.getByText("Clean"));
  await save();
  expect(saved()[0].style).toEqual({ background: { kind: "color", color: "ink" } });
  fireEvent.click(screen.getByText("Reset styles to theme"));
  const ask = await screen.findByRole("alertdialog");
  expect(ask).toHaveTextContent("your brand colours stay");
  fireEvent.click(within(ask).getByText("Reset styles to theme"));
  await save();
  expect(savedPage()).toEqual({ ...draft(), palette });
});

it("puts a picture behind a section, and says when one is no longer in the library", async () => {
  const image = (image_file_id: string) => ({ background: { kind: "image", image_file_id, overlay: "ink", overlay_opacity: 60 } });
  const { sections } = draft();
  state = admin({ draft: { ...draft(), sections: [sections[0], { ...sections[1], style: image("gone") }, sections[2]] } });
  render(<App />);
  await screen.findByLabelText("Heading");
  fireEvent.click(document.querySelector('[data-section="about"]')!);
  expect(screen.getByRole("alert")).toHaveTextContent("This picture isn't in your library any more");
  fireEvent.click(screen.getByRole("button", { name: "Change" }));
  fireEvent.click(await screen.findByRole("button", { name: "Use this image" }));
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(document.querySelector('[data-section="about"] img')).toHaveAttribute("src", "/f1.jpg");
  const crop = screen.getByRole("slider", { name: "Crop position" });
  fireEvent.keyDown(crop, { key: "ArrowLeft" });
  expect(crop).toHaveAttribute("aria-valuetext", "45% across, 50% down");
  await save();
  expect(saved()[1].style).toEqual({ background: { ...image("f1").background, focal: { x: 45, y: 50 } } });
});

it("shows the page as a phone does, and edits it there", async () => {
  render(<App />);
  await screen.findByLabelText("Heading");
  const toPhone = screen.getByRole("radio", { name: "Phone" });
  expect(toPhone.textContent).toBe("");
  fireEvent.click(toPhone);
  const frame = screen.getByTitle<HTMLIFrameElement>("Your page on a phone"), phone = await waitFor(() => { const body = frame.contentDocument!.body; expect(body.querySelector("h1")).not.toBeNull(); return within(body); });
  const inner = frame.contentWindow as Window & typeof globalThis;
  Object.assign(inner.Range.prototype, { getClientRects: () => [], getBoundingClientRect: () => new DOMRect() }); inner.document.elementFromPoint = () => null;
  // The page is in the phone alone, with the app's styles.
  expect(document.querySelector("h1[id=tp-hero]")).toBeNull(); expect(frame.style.width).toBe("390px");
  fireEvent.click(phone.getByText("We build things."));
  type(await phone.findByLabelText("Text, on the page"), "Really. ");
  expect(screen.getByLabelText("Text")).toHaveTextContent("Really.");
  expect(screen.getByRole("toolbar")).toBeInTheDocument();
  fireEvent.keyDown(phone.getByLabelText("Text, on the page"), { key: "z", ctrlKey: true });
  expect(phone.getByLabelText("Text, on the page").textContent).toBe("We build things."); expect(status()).not.toMatch(/Unsaved/);
  fireEvent.keyDown(phone.getByLabelText("Text, on the page"), { key: "Escape" });
  expect(phone.queryByLabelText("Text, on the page")).toBeNull();
  fireEvent.click(screen.getByRole("radio", { name: "Desktop" }));
  expect(document.querySelector("h1[id=tp-hero]")).not.toBeNull(); expect(screen.queryByTitle("Your page on a phone")).not.toBeInTheDocument();
});

it("hides a section on phones, keeps it findable there, and never offers that for sign-up", async () => {
  render(<App />);
  await screen.findByLabelText("Heading");
  const parts = within(screen.getByRole("navigation", { name: "Talent page parts" })), shown = () => screen.getByRole("checkbox", { name: "Show this section on phones" });
  fireEvent.click(parts.getByRole("button", { name: "About us" })); fireEvent.click(screen.getByRole("button", { name: "On phones" }));
  fireEvent.click(within(screen.getByRole("radiogroup", { name: "Text size" })).getByRole("radio", { name: "XL" }));
  fireEvent.click(shown());
  await save();
  expect(saved()[1]).toEqual({ ...draft().sections[1], style: { phone: { size: "xl", hidden: true } } });
  expect(parts.getByText("Hidden on phones")).toBeInTheDocument();
  // The strip in its place opens the option that brings it back.
  fireEvent.click(parts.getByRole("button", { name: "Design" }));
  const strip = () => screen.queryByText((_, node) => node?.textContent === "About us is hidden on phones");
  fireEvent.click(strip()!);
  expect(shown()).not.toBeChecked(); fireEvent.click(shown());
  expect(strip()).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Same as larger screens" }));
  await save();
  expect(saved()).toEqual(draft().sections);
  fireEvent.click(document.querySelector('[data-section="signup"]')!); fireEvent.click(screen.getByRole("button", { name: "On phones" }));
  expect(screen.queryByRole("checkbox", { name: "Show this section on phones" })).not.toBeInTheDocument();
});

it("plays an animation when it is chosen, and keeps everything in sight while editing", async () => {
  const played: string[] = [];
  Object.assign(HTMLElement.prototype, { animate(this: HTMLElement) { played.push(this.parentElement!.getAttribute("data-section")!); } });
  try {
    render(<App />);
    await screen.findByLabelText("Heading");
    const parts = within(screen.getByRole("navigation", { name: "Talent page parts" }));
    fireEvent.click(parts.getByRole("button", { name: "About us" })); fireEvent.click(screen.getByRole("button", { name: "Animation" }));
    fireEvent.click(screen.getByRole("radio", { name: "None" }));
    expect(played).toEqual([]);
    fireEvent.click(parts.getByRole("button", { name: "Design" })); fireEvent.click(screen.getByRole("button", { name: "Animation" }));
    fireEvent.click(screen.getByRole("radio", { name: "Slide up" }));
    expect(played).toEqual(["hero", "signup"]); expect(document.querySelector("[data-wait]")).toBeNull();
    await save();
    expect(savedPage()).toMatchObject({ page_style: { animation: "slide" }, sections: [{ id: "hero" }, { style: { animation: "none" } }, { id: "signup" }] });
    fireEvent.click(screen.getByRole("button", { name: "Undo" })); fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    await save();
    expect(savedPage()).toEqual(draft());
  } finally { delete (HTMLElement.prototype as Partial<HTMLElement>).animate; }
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

it("keeps every letter when typing runs ahead of the page being redrawn", () => {
  const add = (text: string) => { const { view } = editorOf(screen.getByLabelText("Heading")); view.dispatch(view.state.tr.insertText(text, view.state.doc.content.size - 1)); };
  let shown = "";
  const Field = () => {
    const [doc, setDoc] = useState(literalDoc("a"));
    shown = plainText(doc);
    // The next letters land right after the draft is drawn, and before React's later effects have run.
    useLayoutEffect(() => { if (shown === "ab") add("c"); });
    useEffect(() => { if (shown === "ab") add("d"); });
    return <RichEditor value={doc} onChange={setDoc} title limit={120} label="Heading" placeholder="" colors={themeColors(THEMES.clean, "#2563eb")} ground={{ behind: ["#ffffff"], text: "#0f172a" }} />;
  };
  render(<Field />);
  act(() => add("b"));
  expect(shown).toBe("abcd");
  expect(screen.getByLabelText("Heading")).toHaveTextContent("abcd");
});

it("adds a section with nothing invented in it, and explains beside the field what is missing", async () => {
  render(<App />);
  await screen.findByLabelText("Heading");
  addSection("Testimonials");
  const list = within(screen.getByRole("navigation", { name: "Talent page parts" }));
  expect(screen.getByText("No testimonials yet")).toBeInTheDocument();
  expect(list.getByText("Empty, not shown")).toBeInTheDocument();
  await save();
  expect(saved()[2]).toMatchObject({ type: "testimonials", items: [] });

  fireEvent.click(screen.getByRole("button", { name: "Add testimonial" }));
  expect(list.queryByText("Empty, not shown")).toBeNull();
  replace(screen.getByRole("textbox", { name: "testimonial 1 name" }), "Adaora Example");
  expect(screen.getByText("Add a quote before you save.")).not.toHaveClass("text-destructive");
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Testimonials (section 3) needs a quote for testimonial 1");
  expect(screen.getByText("Add a quote before you save.")).toHaveClass("text-destructive");
  replace(screen.getByRole("textbox", { name: "testimonial 1 quote" }), "They listened.");
  const role = screen.getByLabelText("Role (optional)");
  fireEvent.change(role, { target: { value: "Site manager" } });
  await save();
  expect(saved()[2].items).toEqual([expect.objectContaining({ title: "Adaora Example", text: "They listened.", role: "Site manager" })]);
  // An option left empty is left out, as the server wants it.
  fireEvent.change(role, { target: { value: "" } });
  await save();
  expect(saved()[2].items![0]).not.toHaveProperty("role");
});

it("adds a logo from the library, keeps its image from being deleted, and completes its web address", async () => {
  render(<App />);
  await screen.findByLabelText("Heading");
  addSection("Logos");
  fireEvent.click(screen.getByRole("button", { name: "Add logo" }));
  // Leaving without a picture adds nothing.
  fireEvent.keyDown(await screen.findByRole("dialog", { name: "Images" }), { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(screen.queryByLabelText("Company name")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Add logo" }));
  fireEvent.click(await screen.findByRole("button", { name: "Use this image" }));
  fireEvent.change(await screen.findByLabelText("Company name"), { target: { value: "Iroko" } });
  expect(screen.getByRole("img", { name: "Iroko" })).toHaveAttribute("src", "/f1.jpg");
  const web = screen.getByLabelText("Web address (optional)");
  fireEvent.focus(web); fireEvent.change(web, { target: { value: "example.com/iroko" } });
  expect(web).toHaveAttribute("aria-invalid", "false");
  fireEvent.blur(web);
  await save();
  expect(saved()[2].items).toEqual([{ title: "Iroko", image_file_id: "f1", url: "https://example.com/iroko" }]);

  fireEvent.click(screen.getByRole("button", { name: "Change" }));
  fireEvent.click(await screen.findByRole("button", { name: "Delete this image" }));
  expect(within(screen.getByRole("dialog")).getByRole("alert")).toHaveTextContent("This image is used in Logos (section 3). Remove it there first.");
  expect(calls.some(({ method }) => method === "DELETE")).toBe(false);
});

it("takes only a link to one video, and says so beside it", async () => {
  render(<App />);
  await screen.findByLabelText("Heading");
  addSection("Video");
  const link = screen.getByLabelText("Video link");
  fireEvent.focus(link); fireEvent.change(link, { target: { value: "https://example.com/film" } });
  expect(screen.queryByText(/This isn't a link to one/)).toBeNull();
  fireEvent.blur(link);
  expect(link).toHaveAccessibleDescription(/This isn't a link to one YouTube or Vimeo video/);
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Video (section 3) needs a link to a YouTube or Vimeo video");
  fireEvent.change(link, { target: { value: "youtu.be/abcdefghijk" } }); fireEvent.blur(link);
  await save();
  expect(saved()[2]).toMatchObject({ type: "video", video_url: "https://youtu.be/abcdefghijk" });
  expect(document.querySelector("iframe")).toBeNull();
});

// Building a blank section from its options alone, the way a keyboard or a screen reader does.
const addBlank = (start: string) => { addSection("Blank section"); fireEvent.click(within(screen.getByRole("dialog", { name: "Choose a section to add" })).getByRole("button", { name: start })); };
const panel = () => within(document.querySelector<HTMLElement>("aside [data-panel-title]")!.closest("aside")!);
const add = async (place: string, element: string) => { fireEvent.click(panel().getByRole("button", { name: `Add an element to ${place}` })); fireEvent.click(within(await screen.findByRole("dialog", { name: "Choose an element to add" })).getByRole("button", { name: element })); };
const go = (step: string) => fireEvent.click(within(screen.getByRole("navigation", { name: "Where this is" })).getByRole("button", { name: step }));
const blankRows = () => savedPage().sections.find((section) => section.type === "blank")!.rows!;
const spoken = () => [...document.querySelectorAll("[aria-live=polite].sr-only")].pop()!.textContent!.trim();

it("builds a blank section from a layout, and says what each action did", async () => {
  render(<App />);
  await screen.findByLabelText("Heading");
  addBlank("Two equal");
  const list = within(screen.getByRole("navigation", { name: "Talent page parts" }));
  expect(list.getByText("Empty, not shown")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Name (optional)"), { target: { value: "A week with us" } });
  expect(list.getByText("A week with us")).toBeInTheDocument();

  await add("row 1, column 1", "Heading");
  expect(spoken()).toBe("Heading added. Row 1, column 1, 1 of 1.");
  replace(await screen.findByLabelText("Heading, on the page"), "On site");
  go("A week with us"); await add("row 1, column 2", "Button");
  await waitFor(() => expect(screen.getByLabelText("Wording")).toHaveFocus());
  fireEvent.change(screen.getByLabelText("Wording"), { target: { value: "Join us" } });
  // A new button leads to the sign-up, and shows its sections by name.
  const sections = screen.getByLabelText<HTMLSelectElement>("Section");
  expect(sections).toHaveValue("signup"); expect([...sections.options].map(({ text }) => text)).toEqual(["Work with Kora Studio", "About us", "Join our talent pool"]);
  fireEvent.click(screen.getByLabelText("Move button left"));
  expect(spoken()).toBe("Button moved. Row 1, column 1, 1 of 2.");
  fireEvent.click(screen.getByLabelText("Duplicate button"));
  expect(spoken()).toBe("Button duplicated. Row 1, column 1, 2 of 3.");
  await save();
  const [row, ...more] = blankRows(), [button, copy, heading] = row.columns[0].elements;
  expect([more, row.layout, row.columns[1].elements]).toEqual([[], "two", []]);
  expect(button).toMatchObject({ type: "button", label: "Join us", target: { kind: "section", section_id: "signup" } }); expect(copy).toEqual({ ...button, id: expect.not.stringMatching(button.id) }); expect(heading).toMatchObject({ type: "heading", title: "On site" });
});

it("changes a row to fewer columns without losing anything, and takes it back in one step", async () => {
  const rows = [{ id: "r1", layout: "two", columns: [{ id: "c1", elements: [{ id: "t1", type: "text", text: "One" }] }, { id: "c2", elements: [{ id: "t2", type: "text", text: "Two" }, { id: "t3", type: "text", text: "Three" }] }] }];
  state = admin({ draft: { ...draft(), sections: [...draft().sections.slice(0, 2), { id: "built", type: "blank", enabled: true, rows }, draft().sections[2]] } });
  render(<App />);
  await screen.findByLabelText("Heading");
  fireEvent.click(within(screen.getByRole("navigation", { name: "Talent page parts" })).getByRole("button", { name: /^Blank section/ }));
  fireEvent.click(panel().getByRole("button", { name: /^Row 1/ })); fireEvent.click(screen.getByRole("radio", { name: "One column" }));
  expect(spoken()).toBe("Layout changed to one column. 2 elements moved to the bottom of column 1.");
  await save();
  expect(blankRows()).toEqual([{ id: "r1", layout: "one", columns: [{ id: "c1", elements: [...rows[0].columns[0].elements, ...rows[0].columns[1].elements] }] }]);
  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  await save();
  expect(blankRows()).toEqual(rows);
});

it("saves the rest while an address isn't finished, and keeps what was typed", async () => {
  render(<App />);
  await screen.findByLabelText("Heading");
  addBlank("One column"); await add("row 1", "Button");
  fireEvent.change(await screen.findByLabelText("Wording"), { target: { value: "Our site" } });
  fireEvent.click(screen.getByRole("radio", { name: "Email" }));
  const email = screen.getByLabelText("Email address");
  fireEvent.focus(email); fireEvent.change(email, { target: { value: "jobs@" } });
  expect(email).not.toHaveAttribute("aria-invalid", "true");
  fireEvent.blur(email);
  expect(email).toHaveAccessibleDescription(/This email address isn't finished, so it isn't saved yet/);
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
  expect(await screen.findByText("Draft saved, except for an address that isn't finished. Publish to update the live page.")).toBeInTheDocument();
  expect(blankRows()[0].columns[0].elements).toEqual([{ id: expect.any(String), type: "button", label: "Our site" }]);
  expect(email).toHaveValue("jobs@"); expect(status()).toMatch(/Unsaved/);
  fireEvent.change(email, { target: { value: "jobs@kora.test" } });
  await save();
  expect(blankRows()[0].columns[0].elements).toMatchObject([{ target: { kind: "email", address: "jobs@kora.test" } }]);
  expect(status()).not.toMatch(/Unsaved/);
});

it("counts a double-click in a picker once", async () => {
  render(<App />);
  await screen.findByLabelText("Heading");
  addBlank("One column");
  expect(document.querySelector("[data-once]")).toBeNull(); // no pointer, nothing to guard
  fireEvent.click(panel().getByRole("button", { name: /^Add an element to/ }));
  fireEvent.click(within(await screen.findByRole("dialog", { name: "Choose an element to add" })).getByRole("button", { name: "Heading" }), { detail: 1, clientX: 200, clientY: 100 });
  const heading = await screen.findByLabelText("Heading, on the page"), spot = document.querySelector<HTMLElement>("[data-once]")!;
  expect(spot).toHaveStyle({ left: "184px", top: "84px" });
  // The second press neither ends the editing nor takes the focus.
  fireEvent.pointerDown(spot); expect(fireEvent.mouseDown(spot)).toBe(false);
  expect(heading).toBeInTheDocument(); expect(screen.getByLabelText("Heading, on the page")).toBe(heading);
  await waitFor(() => expect(spot).not.toBeInTheDocument());
});

it("explains the limits of a blank section before anything is refused", async () => {
  const words = Array.from({ length: 40 }, (_, index) => ({ id: `t${index}`, type: "text", text: `Words ${index}` }));
  state = admin({ draft: { ...draft(), sections: [...draft().sections.slice(0, 2), { id: "full", type: "blank", enabled: true, rows: Array.from({ length: 6 }, (_, index) => ({ id: `r${index}`, layout: "one", columns: [{ id: `c${index}`, elements: index ? [] : words }] })) }, draft().sections[2]] } });
  render(<App />);
  await screen.findByLabelText("Heading");
  fireEvent.click(within(screen.getByRole("navigation", { name: "Talent page parts" })).getByRole("button", { name: /^Blank section/ }));
  expect(panel().getByText(/all 6 rows it can have/)).toBeInTheDocument(); expect(panel().getByText(/all 40 elements it can have/)).toBeInTheDocument();
  expect(panel().queryByRole("button", { name: "Add row" })).toBeNull();
  fireEvent.click(panel().getByRole("button", { name: "Add an element to row 2" }));
  expect(within(await screen.findByRole("dialog", { name: "Choose an element to add" })).getByText(/Delete one to make room/)).toBeInTheDocument();
  fireEvent.keyDown(document.activeElement!, { key: "Escape" });
  fireEvent.click(panel().getByRole("button", { name: /^Row 1/ }));
  fireEvent.click(panel().getByRole("button", { name: "Duplicate row" }));
  expect(spoken()).toMatch(/all 6 rows it can have/); expect(status()).not.toMatch(/Unsaved/);
});

it("gives the keyboard its place back when the library closes, and one in the options when an undo takes its place away", async () => {
  render(<App />);
  await screen.findByLabelText("Heading");
  addBlank("One column"); await add("row 1", "Picture");
  const library = await screen.findByRole("dialog", { name: "Images" }), title = () => document.querySelector("[data-panel-title]");
  fireEvent.keyDown(library, { key: "Escape" });
  await waitFor(() => expect(title()).toHaveFocus()); expect(title()).toHaveTextContent("Picture");
  fireEvent.keyDown(document.activeElement!, { key: "z", ctrlKey: true });
  await waitFor(() => expect(title()).toHaveFocus()); expect(title()).toHaveTextContent("Blank section");
});
