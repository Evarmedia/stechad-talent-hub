import { expect, it } from "vitest";
import type { Doc, Mark } from "../richDoc";
import { literalDoc } from "../richDoc";
import type { PageSection } from "../api";
import { backgroundCss, buttonBox, cardBox, formBox, sectionPlace, wordsPlace, type Background } from "../sectionStyles";
import { READS, THEMES, colorHex, contrastOn, themeColors, type Theme } from "../themes";
import { historyReducer, hold } from "./history";
import { drawnSection, type DraftSection } from "./model";
import { duplicateSection, fixContrast, hardToRead, isStyled, pasteStyles, put, resetStyles, textPlace } from "./styling";

const items = [{ title: "One", text: "First" }, { title: "Two", text: "Second" }];
const make = (type: DraftSection["type"], over: Partial<DraftSection> = {}): DraftSection => ({ id: type, type, enabled: true, title: "Heading", ...(["why", "how", "faq"].includes(type) ? { items } : {}), ...over });
const TYPES = ["hero", "about", "why", "roles", "how", "faq", "text_image", "signup"] as const;
const themes = Object.values(THEMES).map((theme) => [theme, themeColors(theme, "#b4532a")] as const);
const marked = (text: string, ...marks: Mark[]): Doc => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text, marks }] }] });
const clean = [THEMES.clean, themeColors(THEMES.clean, "#2563eb")] as const;
const problems = (section: DraftSection, theme: Theme = clean[0], colors = clean[1]) => hardToRead(section, drawnSection(section, []), theme, colors);

it("keeps the theme's own colours in a section nobody styled", () => {
  for (const [theme, colors] of themes) for (const type of TYPES) {
    const { on } = sectionPlace(make(type), theme, colors), band = type === "hero" && ["bold", "warm"].includes(theme.key);
    expect(on).toMatchObject(band ? { ink: colors.on_accent, bg: colors.accent } : { ink: colors.ink, muted: colors.muted, accent: colors.accent, on_accent: colors.on_accent, line: colors.line });
    expect(problems(make(type), theme, colors)).toEqual([]);
  }
});

it("makes every colour nobody chose read on any background, in every theme", () => {
  const grounds: Background[] = [
    ...(["#000000", "#ffffff", "#7f7f7f", "#fde68a", "#b91c1c", "accent", "line", "surface", "ink"] as const).map((color): Background => ({ kind: "color", color })),
    { kind: "gradient", from: "#0f172a", to: "#1e3a8a", angle: 135 }, { kind: "image", image_url: "/a.jpg", overlay: "#14532d", overlay_opacity: 60 },
  ];
  const low: string[] = [];
  for (const [theme, colors] of themes) for (const background of grounds) for (const type of TYPES) {
    const section = { ...make(type), image_url: "/hero.jpg", style: { background } } as PageSection, words = wordsPlace(section, theme, colors);
    const boxes = [sectionPlace(section, theme, colors), words, ...(section.items ?? []).map((_, index) => cardBox(section, index, theme, colors).place), formBox(section, theme, colors).place];
    for (const { behind, on } of boxes) for (const key of ["ink", "muted", "accent"] as const) if (contrastOn(on[key], behind) < READS) low.push(`${theme.key} ${type} ${key} on ${behind}`);
    if (contrastOn(words.on.on_accent, [words.on.accent]) < 4.3) low.push(`${theme.key} ${type} button on ${words.behind}`);
  }
  expect(low).toEqual([]);
});

it("counts a picture as its overlay and a gradient as everything it passes through", () => {
  const [theme, colors] = clean, at = (background: Background) => sectionPlace(make("about", { style: { background } }) as PageSection, theme, colors).behind;
  expect(at({ kind: "image", image_url: "/a.jpg", overlay: "ink", overlay_opacity: 30 })).toEqual([colors.ink]);
  expect(at({ kind: "gradient", from: "#000000", to: "#ffffff", angle: 90 })).toEqual(["#000000", "#808080", "#ffffff"]);
  expect(backgroundCss({ kind: "gradient", from: "accent", to: "#ffffff", angle: 45 }, colors)).toBe(`linear-gradient(45deg, ${colors.accent}, #ffffff)`);
  // Nothing plain reads from black to white, and no single colour would.
  const section = make("about", { style: { background: { kind: "gradient", from: "#000000", to: "#ffffff", angle: 90 }, text_color: "#ff0000" } });
  expect(problems(section)).toEqual([{ name: "Text colour" }]);
  expect(problems({ ...section, style: { background: section.style!.background } })).toEqual([{ name: "Text on this background" }]);
});

it("draws buttons in a chosen colour with words that read on it", () => {
  const [theme, colors] = clean, place = wordsPlace(make("hero") as PageSection, theme, colors);
  expect(buttonBox(undefined, "primary", place, colors)).toMatchObject({ variant: "filled", style: {} });
  expect(buttonBox({ color: "#fde047", shape: "square" }, "primary", place, colors).style).toEqual({ "--tp-button": "#fde047", "--tp-on-button": "#0b0f14", "--tp-pill": "0px" });
  expect(buttonBox({ color: "#fde047", variant: "text" }, "secondary", place, colors)).toMatchObject({ style: { color: "#fde047" }, behind: ["#ffffff"] });
});

it("stores an option only while it differs from the theme's", () => {
  const section = make("about");
  expect(put(section, "style", put(section.style, "spacing", undefined))).toBe(section);
  const roomy = put(section, "style", put(section.style, "spacing", "roomy"))!;
  expect(roomy).toEqual({ ...section, style: { spacing: "roomy" } });
  expect(put(roomy, "style", put(roomy.style, "spacing", undefined))).toEqual(section);
});

it("resets styles and text styling, and keeps words, links, bold, pictures, alt text and button wording", () => {
  const link: Mark = { type: "link", attrs: { href: "https://a.test" } }, bold: Mark = { type: "bold" };
  const hero = make("hero", {
    image_file_id: "f1", title_rich: { type: "doc", content: [{ type: "paragraph", attrs: { size: "xl", align: "center" }, content: [{ type: "text", text: "Head", marks: [{ type: "color", attrs: { color: "accent" } }] }, { type: "text", text: "ing" }] }] },
    body_rich: marked("Join us", bold, link, { type: "highlight", attrs: { color: "#fde047" } }), style: { spacing: "roomy" }, image_style: { shape: "wide", alt: "Our team" }, buttons: { primary: { label: "Join", color: "ink" }, secondary: { hidden: true, variant: "text" } },
  });
  expect(resetStyles(hero, "primary").buttons).toEqual({ primary: { label: "Join" }, secondary: { hidden: true, variant: "text" } });
  expect(resetStyles(hero, "image")).toEqual({ ...hero, image_style: { alt: "Our team" } });
  const plain = resetStyles(hero);
  expect(plain).toEqual({ id: "hero", type: "hero", enabled: true, title: "Heading", image_file_id: "f1", title_rich: literalDoc("Heading"), body_rich: marked("Join us", bold, link), image_style: { alt: "Our team" }, buttons: { primary: { label: "Join" }, secondary: { hidden: true } } });
  expect([isStyled(hero), isStyled(plain), isStyled(make("why"))]).toEqual([true, false, false]);
  expect(resetStyles(make("why", { cards: { columns: 3 }, items: [{ ...items[0], text_rich: marked("First", { type: "color", attrs: { color: "ink" } }) }] })).items).toEqual([{ ...items[0], text_rich: literalDoc("First") }]);
});

it("pastes only the styles the other section can have, and copies a section under a new id", () => {
  const from = make("why", { style: { text_color: "ink", spacing: "compact" }, cards: { columns: 3 } });
  expect(pasteStyles(make("faq", { cards: { shadow: "soft" } }), from)).toEqual(make("faq", { style: from.style, cards: { columns: 3 } }));
  expect(pasteStyles(make("roles"), from)).toEqual(make("roles", { style: from.style }));
  expect(pasteStyles(make("signup"), from)).toEqual(make("signup", { style: { spacing: "compact" } }));
  const picture = make("text_image", { image_style: { alt: "A desk", focal: { x: 10, y: 10 } } });
  expect(pasteStyles(picture, make("hero", { image_style: { alt: "Our team", shape: "wide", focal: { x: 90, y: 90 } }, buttons: { primary: { label: "Go" } } })).image_style).toEqual({ alt: "A desk", focal: { x: 10, y: 10 }, shape: "wide" });
  // A plain section's style is the theme's, and pasting it takes styles away.
  expect(pasteStyles(from, make("why"))).toEqual(make("why"));
  const copy = duplicateSection([make("hero"), from, make("signup")], "why");
  expect(copy.sections.map(({ id }) => id)).toEqual(["hero", "why", copy.id, "signup"]);
  expect(copy.id).toMatch(/^why-[a-z0-9]+$/); expect(copy.sections[2]).toEqual({ ...from, id: copy.id });
});

it("finds every chosen colour a background makes hard to read, and fixes them together", () => {
  const color = (value: "accent" | `#${string}`): Mark => ({ type: "color", attrs: { color: value } });
  const section = make("why", { title_rich: marked("Why", color("#1e3a8a")), style: { background: { kind: "color", color: "#0f172a" }, text_color: "#334155" }, cards: { background: "#111827", text_color: "#1f2937" }, items: [{ ...items[0], text_rich: marked("First", { type: "highlight", attrs: { color: "#1f2937" } }) }, items[1]] });
  const found = problems(section);
  // The highlighted words take the card's text colour, which is as dark as the highlight.
  expect(found.map(({ name }) => name)).toEqual(["Text colour", "Card text", "Words in the heading", "Words in reason 1"]);
  const fixed = fixContrast(section, problems);
  expect(problems(fixed)).toEqual([]);
  expect(fixed).toMatchObject({ style: { background: section.style!.background }, cards: { background: "#111827" }, title: "Heading" });
  const { behind, text } = textPlace(drawnSection(section, []), "text", 1, ...clean);
  expect([behind, text]).toEqual([["#111827"], "#1f2937"]);
  expect(problems(make("hero", { buttons: { secondary: { variant: "text", color: "#fef9c3" } } })).map(({ name }) => name)).toEqual(["Second button"]);
  expect(problems(make("signup", { form: { background: "#111827", text_color: "ink" } })).map(({ name }) => name)).toEqual(["Form text"]);
  expect(colorHex("ink", clean[1])).toBe(THEMES.clean.ink);
});

it("gives pictures their addresses wherever they sit, and none to one that's gone", () => {
  const media = [{ file_id: "f1", url: "/f1.jpg", created_at: "" }], image = (id: string) => ({ background: { kind: "image" as const, image_file_id: id, overlay: "ink" as const, overlay_opacity: 50 } });
  expect(drawnSection(make("about", { style: image("f1") }), media).style).toEqual({ background: { kind: "image", image_url: "/f1.jpg", overlay: "ink", overlay_opacity: 50 } });
  expect(drawnSection(make("hero", { image_file_id: "f1", style: image("gone") }), media)).toMatchObject({ image_url: "/f1.jpg", style: { background: { image_url: null } } });
});

it("undoes a whole drag as one step, however long it takes", () => {
  type State = Parameters<typeof historyReducer<number>>[0];
  const drag = hold(), next = hold(), edit = (state: State, value: number, at: number, group: string) => historyReducer(state, { type: "edit", change: () => value, group, at });
  let state: State = { past: [], present: 0, future: [], saved: 0, started: 0, last: 0 };
  for (const [value, at] of [[1, 0], [2, 3000], [3, 20000]]) state = edit(state, value, at, drag);
  state = edit(state, 4, 20100, next);
  expect(state.past).toEqual([0, 3]);
});
