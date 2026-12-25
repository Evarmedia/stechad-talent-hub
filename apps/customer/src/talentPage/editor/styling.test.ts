import { expect, it } from "vitest";
import type { Color, Doc, Mark } from "../richDoc";
import { literalDoc } from "../richDoc";
import { elementsOf, type PageSection } from "../api";
import { columnBox, type BlankElement } from "../blank";
import { backgroundCss, buttonBox, cardBox, cardColumns, flows, formBox, sectionPlace, wordsPlace, type Background } from "../sectionStyles";
import { FONTS, READS, THEMES, colorHex, contrast, contrastOn, onAccent, pageLook, themeColors, type Theme } from "../themes";
import { groupAt, historyReducer, hold } from "./history";
import { videoPlayer } from "../video";
import { ADDABLE, draftProblem, drawnSection, imageUse, lostImage, newSection, writeText, type Draft, type DraftSection } from "./model";
import { LOOKS, applyLook, brandUses, duplicateSection, fixContrast, hardToRead, isElementStyled, isStyled, keepColors, lookOf, newBrandColor, pasteElement, pasteStyles, put, removeBrandColor, resetElement, resetStyles, textPlace } from "./styling";

const items = [{ title: "One", text: "First" }, { title: "Two", text: "Second" }];
const make = (type: DraftSection["type"], over: Partial<DraftSection> = {}): DraftSection => ({ id: type, type, enabled: true, title: "Heading", ...(["why", "how", "faq", "stats", "testimonials", "logos", "gallery"].includes(type) ? { items } : {}), ...over });
const TYPES = ["hero", "about", "why", "roles", "how", "faq", "text_image", "signup", "stats", "testimonials", "logos", "gallery", "video", "cta"] as const;
const themes = Object.values(THEMES).map((theme) => [theme, themeColors(theme, "#b4532a")] as const);
const marked = (text: string, ...marks: Mark[]): Doc => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text, marks }] }] });
const clean = [THEMES.clean, themeColors(THEMES.clean, "#2563eb")] as const;
const problems = (section: DraftSection, theme: Theme = clean[0], colors = clean[1]) => hardToRead(section, drawnSection(section, []), theme, colors);

it("keeps the theme's own colours in a section nobody styled", () => {
  for (const [theme, colors] of themes) for (const type of TYPES) {
    const { on } = sectionPlace(make(type), theme, colors), band = type === "cta" || (type === "hero" && ["bold", "warm"].includes(theme.key));
    expect(on).toMatchObject(band ? { ink: colors.on_accent, bg: colors.accent } : { ink: colors.ink, muted: colors.muted, accent: colors.accent, on_accent: colors.on_accent, line: colors.line });
    expect(problems(make(type), theme, colors)).toEqual([]);
  }
});

it("reads on Warm and Dark pages nobody styled, with any accent", () => {
  const low: string[] = [];
  for (const theme of [THEMES.warm, THEMES.dark]) for (const accent of ["#2563eb", "#b4532a", "#0f766e", "#fde047", "#111827", "#7c3aed", "#dc2626", "#7f7f7f", "#ffffff"]) for (const type of TYPES) {
    const colors = themeColors(theme, accent), section = make(type) as PageSection, form = formBox(section, theme, colors);
    const places = [sectionPlace(section, theme, colors), wordsPlace(section, theme, colors), form.place, ...(section.items ?? []).map((_, index) => cardBox(section, index, theme, colors).place)];
    for (const { behind, on } of places) for (const key of ["ink", "muted", "accent"] as const) if (contrastOn(on[key], behind) < READS) low.push(`${theme.key} ${accent} ${type} ${key} on ${behind}`);
    if (contrastOn((form.style as Record<string, string>)["--tp-error"], form.place.behind) < READS) low.push(`${theme.key} form error`);
  }
  expect(low).toEqual([]);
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
    if (contrastOn(words.on.on_accent, [words.on.accent]) < READS) low.push(`${theme.key} ${type} button on ${words.behind}`);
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
  // Phones always show the sign-up section.
  const quiet = make("about", { style: { animation: "slide", phone: { hidden: true, size: "l" } } });
  expect(pasteStyles(make("faq"), quiet).style).toEqual(quiet.style);
  expect(pasteStyles(make("signup"), quiet).style).toEqual({ animation: "slide", phone: { size: "l" } });
  expect(pasteStyles(make("signup"), make("about", { style: { phone: { hidden: true } } }))).toEqual(make("signup"));
  expect(resetStyles(quiet)).toEqual(make("about"));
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
  const { behind, text } = textPlace(drawnSection(section, []), `${section.id}.1.text`, ...clean);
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

it("finds words that read on any accent", () => {
  const low: string[] = [];
  for (let r = 0; r < 256; r += 15) for (let g = 0; g < 256; g += 15) for (let b = 0; b < 256; b += 15) { const hex = "#" + [r, g, b].map((part) => part.toString(16).padStart(2, "0")).join(""); if (contrast(onAccent(hex), hex) < READS) low.push(hex); }
  expect(low).toEqual([]);
});

it("reads in every ready-made look, for every section type, on every theme and with any accent", () => {
  const low: string[] = [];
  let checked = 0;
  for (const accent of ["#2563eb", "#b4532a", "#fde047", "#7f7f7f", "#000000", "#ffffff", "#10b981", "#ec4899", "#0f172a", "#dc2626"]) for (const theme of Object.values(THEMES)) for (const type of TYPES) for (const look of LOOKS) for (const picture of [undefined, "f1"]) {
    const colors = themeColors(theme, accent), styled = applyLook(make(type, picture ? { image_file_id: picture } : {}), look, theme, colors), drawn = { ...styled, image_url: picture } as PageSection;
    const places = [sectionPlace(drawn, theme, colors), wordsPlace(drawn, theme, colors), ...(styled.items ?? []).map((_, index) => cardBox(drawn, index, theme, colors).place), ...(type === "signup" ? [formBox(drawn, theme, colors).place] : [])];
    for (const { behind, on } of places) for (const [name, ratio] of [...(["ink", "muted", "accent"] as const).map((key) => [key, contrastOn(on[key], behind)] as const), ["button", contrast(on.on_accent, on.accent)] as const]) { checked += 1; if (ratio < READS) low.push(`${theme.key} ${accent} ${type} ${look}: ${name} ${ratio.toFixed(2)}`); }
    // The theme's accent bands and first card draw some text half transparent, so a look never leaves them to the theme.
    if ((type === "hero" && ["bold", "warm"].includes(theme.key) && !picture) || (type === "why" && theme.key === "bold")) expect(styled.style?.background).toBeDefined();
  }
  expect(low).toEqual([]);
  expect(checked).toBeGreaterThan(10000);
});

it("applies a look as ordinary style fields, keeping words, pictures, layout and coloured words", () => {
  const [theme, colors] = clean, photo = { background: { kind: "image" as const, image_file_id: "f1", overlay: "ink" as const, overlay_opacity: 40 } };
  const why = make("why", { title_rich: marked("Why", { type: "color", attrs: { color: "accent" } }), style: { spacing: "roomy", text_color: "#ff0000" }, cards: { columns: 3, background: "#123456", border: "strong", border_color: "ink" } });
  expect(applyLook(why, "dark", theme, colors)).toEqual({ ...why, style: { spacing: "roomy", background: { kind: "color", color: "ink" } }, cards: { columns: 3, border: "strong" } });
  // A picture stays, under the look's colour.
  expect(applyLook(make("about", { style: photo }), "accent", theme, colors).style).toEqual({ background: { ...photo.background, overlay: "accent" } });
  expect(applyLook(make("hero", { buttons: { primary: { label: "Join", color: "#ff0000" }, secondary: { color: "ink" } } }), "accent", theme, colors).buttons).toEqual({ primary: { label: "Join" } });
  expect([applyLook(why, "accent", theme, colors).cards, applyLook(make("faq"), "accent", theme, colors).cards]).toEqual([{ columns: 3, background: "bg", border: "strong" }, undefined]);
  expect(applyLook(make("signup"), "dark", theme, colors)).toMatchObject({ style: { background: { color: "ink" } }, form: { background: "bg" } });
  // What the theme does already stores nothing, and choosing the current look changes nothing.
  for (const [type, look] of [["about", "tinted"], ["why", "plain"], ["signup", "plain"]] as const) { expect(lookOf(make(type), theme, colors)).toBe(look); expect(applyLook(applyLook(make(type), "dark", theme, colors), look, theme, colors)).toEqual(make(type)); }
  for (const type of TYPES) for (const [on, tones] of themes) for (const look of LOOKS) expect(lookOf(applyLook(make(type), look, on, tones), on, tones)).toBe(look);
  expect([lookOf(make("hero"), THEMES.bold, themeColors(THEMES.bold, "#2563eb")), lookOf(make("why"), THEMES.dark, themeColors(THEMES.dark, "#2563eb"))]).toEqual(["accent", "plain"]);
  expect(lookOf({ ...why, style: { background: { kind: "color", color: "ink" } } }, theme, colors)).toBeUndefined();
});

it("follows a brand colour everywhere, and leaves its value behind when it is removed", () => {
  const sun = { id: "sun", name: "Sun", color: "#ffb300" }, sea = { id: "sea", name: "Sea", color: "#004466" }, ref: Color = "brand:sun";
  const draft: Draft = { theme: "clean", accent: "#2563eb", logo_file_id: null, palette: [sun, sea], sections: [
    make("hero", { title: "brand:sun", title_rich: marked("brand:sun", { type: "bold" }, { type: "highlight", attrs: { color: ref } }), buttons: { primary: { label: "brand:sun", color: ref } } }),
    make("why", { enabled: false, style: { background: { kind: "gradient", from: ref, to: "brand:sea", angle: 90 } }, cards: { border_color: ref }, items: [items[0], { ...items[1], text_rich: marked("Second", { type: "color", attrs: { color: ref } }) }] }),
    make("signup", { form: { button_color: "brand:sea" } }),
  ] };
  const { colors, style } = pageLook(draft);
  expect([colorHex(ref, colors), (style as Record<string, string>)["--tp-theme-brand-sun"]]).toEqual(["#ffb300", "#ffb300"]);
  // Automatic text colours and the contrast check know what the colour is.
  expect(sectionPlace(drawnSection({ ...make("about"), style: { background: { kind: "color", color: "brand:sea" } } }, []), THEMES.clean, colors).on.ink).toBe("#ffffff");
  expect(problems(make("about", { title_rich: marked("A", { type: "color", attrs: { color: ref } }) }), THEMES.clean, colors)).toMatchObject([{ name: "Words in the heading" }]);
  expect(brandUses(draft, sun)).toEqual([{ section: "brand:sun", parts: ["heading", "main button"] }, { section: "Heading", parts: ["background", "cards", "reason 2"] }]);
  const after = removeBrandColor(draft, sun);
  expect(after.palette).toEqual([sea]);
  // Words that only look like a reference are words.
  expect(after.sections[0]).toEqual({ ...draft.sections[0], title_rich: marked("brand:sun", { type: "bold" }, { type: "highlight", attrs: { color: "#ffb300" } }), buttons: { primary: { label: "brand:sun", color: "#ffb300" } } });
  expect(after.sections[1]).toMatchObject({ style: { background: { from: "#ffb300", to: "brand:sea" } }, cards: { border_color: "#ffb300" } });
  expect(JSON.stringify(after.sections[1])).not.toContain("brand:sun"); expect(after.sections[2]).toBe(draft.sections[2]);
  expect(removeBrandColor(after, sea)).not.toHaveProperty("palette");
  // A style copied before the colour went, and text pasted from another page, never bring back a name nobody knows.
  expect(keepColors(make("about", { style: { text_color: ref } }), pageLook(after).colors, colors).style).toEqual({ text_color: "#ffb300" });
  const pasted = marked("Hi", { type: "bold" }, { type: "color", attrs: { color: "brand:other" } });
  expect(writeText(after, "hero.title", pasted).sections[0].title_rich).toEqual(marked("Hi", { type: "bold" }));
  expect(writeText(after, "hero.title", marked("Hi", { type: "color", attrs: { color: "brand:sea" } })).sections[0].title_rich).toEqual(marked("Hi", { type: "color", attrs: { color: "brand:sea" } }));
  const next = newBrandColor([{ ...sun, name: "Brand colour 1" }], "#112233");
  expect(next).toEqual({ id: expect.stringMatching(/^[a-z0-9-]{3,40}$/), name: "Brand colour 2", color: "#112233" });
});

it("puts the page's own fonts, size and corners over the theme's, and changes nothing without them", () => {
  for (const theme of Object.values(THEMES)) {
    const { theme: same, style } = pageLook({ theme: theme.key, accent: "#2563eb" });
    expect(same).toEqual(theme); expect(style).not.toHaveProperty("--tp-scale");
    expect(style).toMatchObject({ "--tp-radius": theme.radius, "--tp-pill": theme.key === "bold" ? "0px" : "999px", "--tp-field-radius": theme.key === "bold" ? "0px" : "10px" });
  }
  const { theme, style } = pageLook({ theme: "bold", accent: "#2563eb", page_style: { heading_font: "serif", body_font: "technical", base_size: "l", radius: "soft" } });
  expect(theme).toMatchObject({ heading: FONTS.serif.css, body: FONTS.technical.css, radius: "12px" });
  expect(style).toMatchObject({ fontFamily: FONTS.technical.css, "--tp-scale": 1.125, "--tp-radius": "12px", "--tp-pill": "10px", "--tp-field-radius": "10px" });
  // Corners set on one element still win.
  const box = (over: Partial<DraftSection>) => cardBox(make("why", over) as PageSection, 1, theme, clean[1]).style.borderRadius;
  expect([box({}), box({ cards: { radius: "round" } })]).toEqual(["12px", "28px"]);
  expect(formBox(make("signup", { form: { radius: "square" } }), theme, clean[1]).style).toMatchObject({ borderRadius: "0px", "--tp-field-radius": "0px" });
});

it("keeps a shared step whole across places, and other changes apart", () => {
  const step = hold();
  expect([groupAt(step, "hero"), groupAt("typing", "hero.title"), groupAt(undefined, "hero")]).toEqual([step, "typing:hero.title", undefined]);
});

it("keeps the last row of cards full, and gives logos a light tile where the page is dark", () => {
  const [theme, colors] = clean, columns = (type: DraftSection["type"], count: number) => cardColumns(make(type, { items: Array.from({ length: count }, () => items[0]) }), theme);
  expect([1, 2, 3, 4, 5, 6, 8, 12].map((count) => columns("stats", count))).toEqual([1, 2, 3, 4, 3, 3, 4, 3]);
  expect([1, 2, 3, 4, 5, 12].map((count) => columns("testimonials", count))).toEqual([1, 2, 3, 2, 3, 3]);
  expect([columns("why", 3), columns("how", 2), columns("faq", 9)]).toEqual([2, 3, 1]);
  const logos = make("logos") as PageSection, dark = THEMES.dark, tones = themeColors(dark, "#2563eb"), onDark = { ...logos, style: { background: { kind: "color", color: "ink" } } } as PageSection;
  expect([flows(logos, theme, colors), flows(logos, dark, tones), flows(onDark, theme, colors)]).toEqual([true, false, false]);
  expect([cardBox(logos, 0, dark, tones).place.behind, cardBox(onDark, 0, theme, colors).place.behind]).toEqual([[tones.ink], [colors.bg]]);
  expect(cardBox({ ...logos, cards: { background: "#0f172a" } }, 0, theme, colors).place.behind).toEqual(["#0f172a"]);
});

it("pastes no text colour onto pictures, which have no words", () => {
  const from = make("stats", { cards: { text_color: "#ff0000", background: "ink" } });
  expect(pasteStyles(make("logos"), from).cards).toEqual({ background: "ink" });
  expect(pasteStyles(make("testimonials"), from).cards).toEqual({ background: "ink", text_color: "#ff0000" });
});

it("reads the links the server takes, and builds the player's address from the video's id alone", () => {
  const youtube = "https://www.youtube-nocookie.com/embed/abcdefghijk?autoplay=1&rel=0", vimeo = (rest: string) => `https://player.vimeo.com/video/123456789?${rest}autoplay=1&dnt=1`;
  for (const link of ["https://www.youtube.com/watch?v=abcdefghijk&t=30", "https://youtu.be/abcdefghijk?list=x", "http://m.youtube.com/shorts/abcdefghijk", "https://youtube.com/live/abcdefghijk/", "https://www.youtube-nocookie.com/embed/abcdefghijk?onload=x"]) expect(videoPlayer(link)).toBe(youtube);
  for (const link of ["https://vimeo.com/123456789", "https://vimeo.com/channels/staffpicks/123456789", "https://vimeo.com/groups/film/videos/123456789", "https://player.vimeo.com/video/123456789?h="]) expect(videoPlayer(link)).toBe(vimeo(""));
  for (const link of ["https://vimeo.com/123456789/abc123def4", "https://vimeo.com/123456789?h=abc123def4", "https://player.vimeo.com/video/123456789?h=abc123def4&badge=0"]) expect(videoPlayer(link)).toBe(vimeo("h=abc123def4&"));
  for (const link of [undefined, "", "abcdefghijk", "youtu.be/abcdefghijk", "https://youtube.com/@kora", "https://www.youtube.com/playlist?list=x", "https://youtube.com/watch?v=short", "https://youtube.com.evil.test/watch?v=abcdefghijk", "https://evil.test/https://youtu.be/abcdefghijk", "javascript:alert(1)//youtu.be/abcdefghijk", "https://vimeo.com/kora", 'https://youtu.be/abcdefghijk"onload="x']) expect(videoPlayer(link)).toBeNull();
});

it("names the section and the field that keep a page from being saved", () => {
  const page = (...sections: DraftSection[]): Draft => ({ theme: "clean", accent: "#2563eb", logo_file_id: null, sections }), says = (section: DraftSection) => draftProblem(page(make("hero"), section))?.message;
  for (const type of ADDABLE) expect(draftProblem(page(newSection(type)))).toBeNull();
  expect(says(make("stats", { items: [{ title: " ", text: "people" }] }))).toBe("Stats (section 2) needs a figure for stat 1");
  expect(says(make("testimonials", { items: [items[0], { title: "Two", text: "" }] }))).toBe("Testimonials (section 2) needs a quote for testimonial 2");
  expect(says(make("logos", { items: [{ title: "", image_file_id: "f1" }] }))).toBe("Logos (section 2) needs a company name for logo 1");
  expect(says(make("logos", { items: [{ title: "Kora", image_file_id: "f1", url: "kora" }] }))).toBe("Logos (section 2) needs a web address that works for logo 1");
  expect(says(make("gallery", { items: [{ title: "", image_file_id: "f1" }] }))).toBe("Gallery (section 2) needs a description for picture 1");
  expect(says(make("video", { video_url: "https://example.com/film" }))).toBe("Video (section 2) needs a link to a YouTube or Vimeo video");
  expect(draftProblem(page(make("faq", { items: [items[0], { title: "", text: "" }] })))).toEqual({ message: "Questions (section 1) needs a title for question 2", section: "faq", at: "faq.1.title" });
});

it("finds where a picture is used, and which one has left the library", () => {
  const media = [{ file_id: "f1", url: "/f1.jpg", created_at: "" }], logos = make("logos", { items: [{ title: "A", image_file_id: "f1" }, { title: "B", image_file_id: "f2" }] });
  const page = (over: Partial<Draft>): Draft => ({ theme: "clean", accent: "#2563eb", logo_file_id: null, sections: [make("hero"), logos], ...over });
  expect(["f2", "f3"].map((id) => imageUse(page({}), id))).toEqual(["Logos (section 2)", undefined]);
  expect(imageUse(page({ logo_file_id: "f1" }), "f1")).toBe("your logo");
  expect(lostImage(page({}), media)).toMatchObject({ section: "logos", group: "content", at: "logos.1.title", message: expect.stringContaining("Logos (section 2)") });
  expect(lostImage(page({ logo_file_id: "f9" }), media)).toMatchObject({ section: "design" });
  expect(lostImage(page({ sections: [make("video", { image_file_id: "f9" })] }), media)).toMatchObject({ section: "video", group: "image" });
  expect(lostImage(page({ sections: [make("cta", { style: { background: { kind: "image", image_file_id: "f9", overlay: "ink", overlay_opacity: 60 } } })] }), media)).toMatchObject({ section: "cta", group: "background" });
  expect(lostImage(page({ sections: [make("hero")] }), media)).toBeNull();
});

// A blank section with one row: elements straight on the section, and the same in a box.
const element = <T extends BlankElement["type"]>(type: T, over: object = {}, id: string = type) => ({ id, type, ...over }) as Extract<BlankElement, { type: T }>;
const built = (elements: BlankElement[], box?: object, over: Partial<DraftSection> = {}) => make("blank", { title: undefined, rows: [{ id: "r1", layout: "two", columns: [{ id: "c1", elements: [] }, { id: "c2", ...(box ? { box } : {}), elements }] }], ...over });

it("reads inside every box and on every background of a blank section, in every look", () => {
  const low: string[] = [];
  let checked = 0;
  for (const accent of ["#2563eb", "#b4532a", "#fde047", "#7f7f7f", "#000000", "#ffffff"]) for (const theme of Object.values(THEMES)) for (const look of LOOKS) {
    const colors = themeColors(theme, accent);
    for (const box of [undefined, { border: "line" }, ...(["accent", "ink", "bg", "surface", "#7f7f7f", "#fde68a", "#b91c1c"] as const).map((background) => ({ background }))]) {
      const styled = applyLook(built([element("text", { text: "Hi" })], box), look, theme, colors), { behind, on } = columnBox(drawnSection(styled, []), styled.rows![0].columns[1], theme, colors).place;
      for (const [name, ratio] of [...(["ink", "muted", "accent"] as const).map((key) => [key, contrastOn(on[key], behind)] as const), ["button", contrast(on.on_accent, on.accent)] as const]) { checked += 1; if (ratio < READS) low.push(`${theme.key} ${accent} ${look} ${JSON.stringify(box)}: ${name} ${ratio.toFixed(2)}`); }
      expect(problems(styled, theme, colors)).toEqual([]);
    }
  }
  expect(low).toEqual([]);
  expect(checked).toBeGreaterThan(4000);
});

it("finds what is hard to read inside a box, and fixes it there", () => {
  const color = (value: Color): Mark => ({ type: "color", attrs: { color: value } });
  const section = built([element("heading", { title: "Head", title_rich: marked("Head", color("#1e3a8a")) }), element("button", { label: "Go", color: "#1f2937", variant: "outline" }), element("icon", { icon: "clock", color: "#1e293b" }), element("icon", { icon: "clock", color: "#111827", background: "#ffffff" }, "tile")], { background: "#0f172a", text_color: "#334155" });
  expect(problems(section).map(({ name }) => name)).toEqual(["Text colour of the box in row 1, column 2", "Heading in row 1, column 2", "Button in row 1, column 2", "Icon in row 1, column 2"]);
  const fixed = fixContrast(section, problems);
  expect(problems(fixed)).toEqual([]);
  expect(fixed.rows![0].columns[1]).toMatchObject({ box: { background: "#0f172a" }, elements: [{ title: "Head" }, { variant: "outline" }, { icon: "clock" }, { id: "tile", color: "#111827" }] });
  expect(textPlace(drawnSection(section, []), `${section.id}.heading.title`, ...clean).behind).toEqual(["#0f172a"]);
});

it("resets and pastes an element's styles, keeping what it shows", () => {
  const link: Mark = { type: "link", attrs: { href: "https://a.test" } }, bold: Mark = { type: "bold" }, tint: Mark = { type: "color", attrs: { color: "accent" } };
  const heading = element("heading", { title: "Head", level: "small", title_rich: { type: "doc", content: [{ type: "paragraph", attrs: { align: "center", size: "l" }, content: [{ type: "text", text: "Head", marks: [tint] }] }] } }), words = element("text", { text: "Join us", text_rich: marked("Join us", bold, link) });
  const button = element("button", { label: "Go", target: { kind: "url", href: "https://a.test" }, color: "ink", variant: "outline", align: "center" }), picture = element("picture", { image_file_id: "f1", align: "center", image_style: { shape: "wide", alt: "A desk", focal: { x: 10, y: 10 } } });
  expect(resetElement(heading)).toEqual({ ...element("heading", { title: "Head", level: "small" }), title_rich: literalDoc("Head") });
  expect([resetElement(button), resetElement(picture)]).toEqual([element("button", { label: "Go", target: button.target }), element("picture", { image_file_id: "f1", image_style: { alt: "A desk" } })]);
  expect([button, picture, resetElement(button), words, element("spacer", { size: "xl" })].map(isElementStyled)).toEqual([true, true, false, false, false]);
  expect(pasteElement(element("button", { label: "Mail", target: { kind: "email", address: "a@b.test" }, shape: "square" }), button)).toEqual(element("button", { label: "Mail", target: { kind: "email", address: "a@b.test" }, color: "ink", variant: "outline", align: "center" }));
  expect(pasteElement(element("picture", { image_file_id: "f2", image_style: { alt: "A door", focal: { x: 90, y: 90 } } }), picture)).toEqual(element("picture", { image_file_id: "f2", align: "center", image_style: { alt: "A door", focal: { x: 90, y: 90 }, shape: "wide" } }));
  // A colour all of a text's words have moves with its style. Links and bold belong to the words.
  expect(pasteElement(element("heading", { title: "Other" }), heading)).toEqual({ ...element("heading", { title: "Other", level: "small" }), title_rich: { type: "doc", content: [{ type: "paragraph", attrs: { align: "center", size: "l" }, content: [{ type: "text", text: "Other", marks: [tint] }] }] } });
  expect((pasteElement(words, element("text", { text: "x", text_rich: marked("x", tint) })) as typeof words).text_rich).toEqual(marked("Join us", bold, link, tint));
  // The whole section: rows keep their columns and what is in them.
  const section = built([button, picture], { background: "ink" }, { name: "Our week", style: { spacing: "roomy" } }), rows = section.rows!.map((row) => ({ ...row, gap: "large" as const, phone: "side_by_side" as const }));
  expect(resetStyles({ ...section, rows })).toEqual({ ...built([resetElement(button), resetElement(picture)]), name: "Our week" });
  expect([isStyled(section), isStyled(built([resetElement(button)]))]).toEqual([true, false]);
});

it("follows brand colours and pictures into the boxes and elements of a blank section", () => {
  const sun = { id: "sun", name: "Sun", color: "#ffb300" }, ref: Color = "brand:sun", media = [{ file_id: "f1", url: "/f1.jpg", created_at: "" }];
  const section = built([element("heading", { title: "brand:sun", title_rich: marked("brand:sun", { type: "color", attrs: { color: ref } }) }), element("icon", { icon: "clock", color: ref, background: ref }), element("divider", { color: ref }), element("picture", { image_file_id: "f1" }), element("video", { video_url: "", image_file_id: "f9" })], { border_color: ref }, { name: "Our week" });
  const draft: Draft = { theme: "clean", accent: "#2563eb", logo_file_id: null, palette: [sun], sections: [make("hero"), section] };
  expect(brandUses(draft, sun)).toEqual([{ section: "Our week", parts: ["box in row 1, column 2", "heading in row 1, column 2", "icon in row 1, column 2", "divider in row 1, column 2"] }]);
  const after = removeBrandColor(draft, sun).sections[1], [heading, ...rest] = elementsOf(after.rows);
  expect(after.rows![0].columns[1].box).toEqual({ border_color: "#ffb300" });
  expect(heading).toMatchObject({ title: "brand:sun", title_rich: marked("brand:sun", { type: "color", attrs: { color: "#ffb300" } }) });
  expect(rest).toMatchObject([{ color: "#ffb300", background: "#ffb300" }, { color: "#ffb300" }, {}, {}]);
  expect(elementsOf(drawnSection(section, media).rows).slice(3)).toMatchObject([{ image_url: "/f1.jpg" }, { image_url: null }]);
  expect(["f1", "f2"].map((id) => imageUse(draft, id))).toEqual(["Our week (section 2)", undefined]);
  expect(lostImage(draft, media)).toMatchObject({ section: "blank", inside: "video", message: expect.stringContaining("Our week (section 2)") });
});
