import type { PageSection, SectionType } from "../api";
import { columnBox, type BlankElement } from "../blank";
import { textKey, type Part } from "../pageContext";
import { isHex, literalDoc, markdownDoc, paragraphsOf, type Color, type Doc, type Inline, type Mark, type ThemeColor } from "../richDoc";
import { buttonBox, cardBox, formBox, isAccentCard, isBand, isPictures, sectionPlace, wordsPlace, type Background, type ButtonKey, type Place, type Styles } from "../sectionStyles";
import { READS, colorHex, contrastOn, readableOn, type BrandEntry, type Colors, type Theme } from "../themes";
import { ELEMENT_NAMES, copyRows, placeName, setColumn, setElement, spotOf } from "./blank";
import { brandRef, itemNoun, mapElements, mapParagraphs, sectionId, sectionName, type Draft, type DraftSection } from "./model";

// What the editor does to styles, as plain functions on a section of the draft.

// Sets one option, or removes it. Options left empty go too, so a section nobody styled stays as it was saved.
export function put<T extends object, K extends keyof T>(target: T | undefined, key: K, value: T[K] | undefined): T | undefined {
  if (target?.[key] === value) return target;
  const { [key]: _old, ...rest } = (target ?? {}) as T;
  const next = value === undefined ? rest : { ...target, [key]: value };
  return Object.keys(next).length ? next as T : undefined;
}
const only = <T extends object>(from: T | undefined, ...keys: (keyof T)[]): T | undefined => keys.reduce<T | undefined>((kept, key) => put(kept, key, from?.[key]), undefined);
const without = <T extends object>(from: T | undefined, ...keys: (keyof T)[]): T | undefined => keys.reduce<T | undefined>((kept, key) => put(kept, key, undefined), from);
const both = <T extends object>(a: T | undefined, b: T | undefined) => (a || b ? { ...a, ...b } as T : undefined);

// Which options each section type has besides its own background and layout, and the elements they belong to.
const STYLED: Partial<Record<SectionType, (keyof Styles)[]>> = { hero: ["image_style", "buttons"], text_image: ["image_style"], why: ["cards"], how: ["cards"], faq: ["cards"], signup: ["form"], stats: ["cards"], testimonials: ["cards"], logos: ["cards"], gallery: ["cards"], video: ["image_style"], cta: ["buttons"] };
const PARTS: Partial<Record<keyof Styles, Part[]>> = { image_style: ["image"], buttons: ["primary", "secondary"], cards: ["cards"], form: ["form"] };
const optionsOf = (type: SectionType): (keyof Styles)[] => ["style", ...(STYLED[type] ?? [])];
export const partsOf = (type: SectionType) => optionsOf(type).flatMap((key) => PARTS[key] ?? []);

type ColorMark = Extract<Mark, { type: "color" | "highlight" }>;
const unstyled = (doc?: Doc) => doc && mapParagraphs(doc, ({ content }) => ({ type: "paragraph", ...(content ? { content: content.reduce<Inline[]>((out, node) => {
  const last = out[out.length - 1];
  if (node.type !== "text") return [...out, node];
  const marks = node.marks?.filter((mark) => mark.type !== "color" && mark.type !== "highlight") ?? [];
  // Pieces that only differed in colour become one again.
  if (last?.type === "text" && JSON.stringify(last.marks ?? []) === JSON.stringify(marks)) return [...out.slice(0, -1), { ...last, text: last.text + node.text }];
  return [...out, { type: "text", text: node.text, ...(marks.length ? { marks } : {}) }];
}, []) } : {}) }));

// An element of a blank section, back to how the theme draws it. What it shows, how large a heading is and how tall a
// space is stay: they are what someone put there.
const stylesOf = ({ type }: BlankElement) => ["variant", "color", "shape", "background", "align", "weight", "width", ...(type === "icon" || type === "spacer" ? ["size"] : [])] as unknown as (keyof BlankElement)[];
export function resetElement(element: BlankElement): BlankElement {
  switch (element.type) {
    case "heading": return element.title_rich ? { ...element, title_rich: unstyled(element.title_rich) } : element;
    case "text": return element.text_rich ? { ...element, text_rich: unstyled(element.text_rich) } : element;
    case "picture": case "video": return put(without(element, ...stylesOf(element))!, "image_style", only(element.image_style, "alt"))!;
    case "spacer": return element;
    default: return without(element, ...stylesOf(element))!;
  }
}
export const isElementStyled = (element: BlankElement) => !same(resetElement(element), element);

// Back to how the theme draws it: one element, or the whole section with its texts. Words, links, bold, italic,
// pictures, alt text, button wording and whether the second button shows are content, and stay.
export function resetStyles(section: DraftSection, part?: Part): DraftSection {
  const image = put(section, "image_style", only(section.image_style, "alt"))!;
  const button = (from: DraftSection, which: ButtonKey) => put(from, "buttons", put(from.buttons, which, only(from.buttons?.[which], "label", "hidden")))!;
  if (part === "image") return image;
  if (part === "primary" || part === "secondary") return button(section, part);
  if (part) return put(section, part, undefined)!;
  const texts = { ...(section.title_rich ? { title_rich: unstyled(section.title_rich) } : {}), ...(section.body_rich ? { body_rich: unstyled(section.body_rich) } : {}),
    ...(section.items ? { items: section.items.map((item) => ({ ...item, ...(item.title_rich ? { title_rich: unstyled(item.title_rich) } : {}), ...(item.text_rich ? { text_rich: unstyled(item.text_rich) } : {}) })) } : {}),
    ...(section.rows ? { rows: mapElements(section.rows, resetElement).map((row) => without({ ...row, columns: row.columns.map((column) => without(column, "box")!) }, "gap", "align", "phone")!) } : {}) };
  return without({ ...button(button(image, "primary"), "secondary"), ...texts }, "style", "cards", "form")!;
}
export const isStyled = (section: DraftSection, part?: Part) => JSON.stringify(resetStyles(section, part)) !== JSON.stringify(section);

// A copied style goes onto any section, as far as that section has the same options. The target keeps its content,
// and its picture's crop, which belongs to that picture.
export function pasteStyles(target: DraftSection, from: DraftSection): DraftSection {
  return optionsOf(target.type).filter((key) => optionsOf(from.type).includes(key)).reduce((next, key) => {
    // The sign-up's words sit on its form, which has a text colour of its own, and phones always show it.
    if (key === "style") return put(next, key, target.type === "signup" ? put(without(from.style, "text_color"), "phone", without(from.style?.phone, "hidden")) : from.style)!;
    if (key === "image_style") return put(next, key, both(without(from.image_style, "alt", "focal"), only(target.image_style, "alt", "focal")))!;
    if (key === "buttons") return put(next, key, (["primary", "secondary"] as const).reduce<Styles["buttons"]>((buttons, which) => put(buttons, which, both(without(from.buttons?.[which], "label", "hidden"), only(target.buttons?.[which], "label", "hidden"))), undefined))!;
    return put(next, key, key === "cards" && isPictures(target) ? without(from.cards, "text_color") : from[key])!;
  }, target);
}

// The same between two elements of one kind. Of a text's colours, only one that all of its words have can move to other words.
function pasteText(target: Doc, from: Doc): Doc {
  const words = paragraphsOf(from).flatMap(({ content = [] }) => content).filter((node) => node.type === "text"), attrs = paragraphsOf(from)[0]?.attrs, isColor = (mark: Mark): mark is ColorMark => mark.type === "color" || mark.type === "highlight";
  const shared = (words[0]?.marks ?? []).filter(isColor).filter((mark) => words.every(({ marks }) => marks?.some((other) => same(other, mark))));
  return mapParagraphs(unstyled(target)!, (block) => ({ ...block, ...(attrs ? { attrs } : {}), ...(block.content && shared.length ? { content: block.content.map((node): Inline => (node.type === "text" ? { ...node, marks: [...(node.marks ?? []), ...shared] } : node)) } : {}) }));
}
export function pasteElement(target: BlankElement, from: BlankElement): BlankElement {
  if (target.type === "heading" && from.type === "heading") return { ...put(target, "level", from.level)!, title_rich: pasteText(target.title_rich ?? literalDoc(target.title), from.title_rich ?? literalDoc(from.title)) };
  if (target.type === "text" && from.type === "text") return { ...target, text_rich: pasteText(target.text_rich ?? markdownDoc(target.text), from.text_rich ?? markdownDoc(from.text)) };
  const next = { ...without(target, ...stylesOf(target)), ...only(from, ...stylesOf(from)) } as BlankElement;
  if ((next.type !== "picture" && next.type !== "video") || from.type !== next.type) return next;
  return put(next, "image_style", both(without(from.image_style, "alt", "focal"), only(next.image_style, "alt", "focal")))!;
}

export function duplicateSection(sections: DraftSection[], id: string): { sections: DraftSection[]; id: string } {
  const at = sections.findIndex((section) => section.id === id), copy = { ...sections[at], id: sectionId(sections[at].type), ...(sections[at].rows ? { rows: copyRows(sections[at].rows) } : {}) };
  return { sections: [...sections.slice(0, at + 1), copy, ...sections.slice(at + 1)], id: copy.id };
}

// Ready-made looks: a background in one of the theme's colours, with every other colour in the section left to follow
// it. Spacing, borders, pictures, words and the colours given to words stay. The Dark theme's text colour is light, so
// its dark look takes the colour of its lines.
export const LOOKS = ["plain", "tinted", "accent", "dark"] as const;
export type LookName = (typeof LOOKS)[number];
const lookColor = (look: LookName, theme: Theme): ThemeColor => ({ plain: "bg", tinted: "surface", accent: "accent", dark: theme.key === "dark" ? "line" : "ink" } as const)[look];
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
export function applyLook(section: DraftSection, look: LookName, theme: Theme, colors: Colors): DraftSection {
  const color = lookColor(look, theme), now = section.style?.background;
  const background: Background = now?.kind === "image" ? { ...now, overlay: color } : now?.kind === "color" ? { ...now, color } : { kind: "color", color };
  let next = put(section, "style", { ...without(section.style, "text_color"), background })!;
  // On a strong background the form is a panel in the page's own colour, and so are cards on the accent: a tint of it is too close to it.
  const cards = without(section.cards, "text_color", "border_color"), plainCards = without(cards, "background"), panels = look === "accent" && section.items && section.type !== "logos" && cardBox(asDrawn({ ...next, cards: plainCards }), 0, theme, colors).boxed;
  next = put(next, "cards", panels ? put(cards, "background", "bg") : plainCards)!;
  for (const which of ["primary", "secondary"] as const) next = put(next, "buttons", put(next.buttons, which, without(next.buttons?.[which], "color")))!;
  next = put(next, "form", put(without(section.form, "text_color", "border_color", "button_color"), "background", section.type === "signup" && (look === "accent" || look === "dark") ? "bg" : undefined))!;
  // Where the theme draws this look already, nothing is stored; unless its own text there is fainter than a look allows.
  const plain = put(next, "style", without(next.style, "background"))!;
  const kept = !next.style?.background || next.style.background.kind === "image" || !drawnAs(plain, look, theme, colors) || !ownReads(plain, theme, colors) ? next : plain;
  return same(kept, section) ? section : kept;
}
const asDrawn = (section: DraftSection) => ({ ...section, image_url: section.image_file_id }) as PageSection;
const drawnAs = (section: DraftSection, look: LookName, theme: Theme, colors: Colors) => sectionPlace(asDrawn(section), theme, colors).behind[0] === colors[lookColor(look, theme)];
function ownReads(section: DraftSection, theme: Theme, colors: Colors) {
  const drawn = asDrawn(section), places = [sectionPlace(drawn, theme, colors), wordsPlace(drawn, theme, colors), ...(section.items ?? []).map((_, index) => cardBox(drawn, index, theme, colors).place), ...(section.rows ?? []).flatMap(({ columns }) => columns.map((column) => columnBox(drawn, column, theme, colors).place))];
  // The accent bands and cards also draw some of their text half transparent.
  return !isBand(drawn, theme) && !isAccentCard(drawn, 0, theme) && places.every(({ behind, on }) => [on.ink, on.muted, on.accent].every((color) => contrastOn(color, behind) >= READS));
}
// The look a section has now: one that was applied, or the one the theme draws while nobody has.
export const lookOf = (section: DraftSection, theme: Theme, colors: Colors) => LOOKS.find((look) => {
  const next = applyLook(section, look, theme, colors);
  return next === section || (!section.style?.background && drawnAs(section, look, theme, colors) && same(put(next, "style", without(next.style, "background")), section));
});

// Brand colours. A style names one by its id, so a new colour reaches every place that uses it.
const COLOR_KEY = /^(color|from|to|overlay|background|text_color|border_color|button_color)$/;
export function mapColors<T>(value: T, change: (color: Color) => Color): T {
  if (!value || typeof value !== "object") return value;
  let changed = false;
  const next = Object.entries(value).map(([key, child]) => {
    const now = typeof child !== "string" ? mapColors(child, change) : COLOR_KEY.test(key) ? change(child as Color) : child;
    changed ||= now !== child;
    return [key, now];
  });
  return !changed ? value : (Array.isArray(value) ? next.map(([, child]) => child) : Object.fromEntries(next)) as T;
}
export function newBrandColor(palette: BrandEntry[], color: string): BrandEntry {
  let n = 1;
  while (palette.some(({ name }) => name === `Brand colour ${n}`)) n += 1;
  return { id: `c-${Math.random().toString(36).slice(2, 10)}`, name: `Brand colour ${n}`, color };
}
// Where a brand colour is used: the sections, and the parts of each.
export function brandUses({ sections }: Draft, entry: BrandEntry) {
  const uses = (value: unknown) => mapColors(value, (color) => (color === brandRef(entry) ? "#000000" : color)) !== value;
  return sections.map((section) => ({ section: sectionName(section), parts: [...new Set(([
    ["background", section.style?.background], ["text colour", { color: section.style?.text_color }], ["heading", section.title_rich], ["text", section.body_rich],
    ["main button", section.buttons?.primary], ["second button", section.buttons?.secondary], ["cards", section.cards], ["form", section.form],
    ...(section.items ?? []).map((item, index) => [`${itemNoun(section.type)} ${index + 1}`, item]),
    ...(section.rows ?? []).flatMap((row) => row.columns.flatMap(({ id, box, elements }) => [[`box in ${placeName(spotOf(section.rows, id)!)}`, box], ...elements.map((element) => [`${ELEMENT_NAMES[element.type].toLowerCase()} in ${placeName(spotOf(section.rows, element.id)!)}`, element])])),
  ] as [string, unknown][]).filter(([, value]) => uses(value)).map(([name]) => name))] })).filter(({ parts }) => parts.length);
}
// Takes a colour out of the palette. The places that used it keep the colour itself.
export const removeBrandColor = (draft: Draft, entry: BrandEntry): Draft => {
  const color = (draft.palette?.find(({ id }) => id === entry.id) ?? entry).color as Color, palette = draft.palette?.filter(({ id }) => id !== entry.id);
  return put({ ...draft, sections: mapColors(draft.sections, (used) => (used === brandRef(entry) ? color : used)) }, "palette", palette?.length ? palette : undefined)!;
};
// A copied style can name a brand colour that is gone since; it arrives as the colour it was.
export const keepColors = <T,>(styled: T, colors: Colors, copied: Colors) => mapColors(styled, (color) => (isHex(color) || color in colors ? color : colorHex(color, copied) as Color));

// Where one text sits: what is behind it, and the colour it has when nobody chose one.
export function textPlace(section: PageSection, key: string, theme: Theme, colors: Colors) {
  const [, item, field = item] = key.split("."), column = spotOf(section.rows, item)?.column;
  const place: Place = column ? columnBox(section, column, theme, colors).place : field === item ? wordsPlace(section, theme, colors) : cardBox(section, Number(item), theme, colors).place;
  return { behind: place.behind, text: field === "title" || (section.type === "testimonials" && field === "text") ? place.on.ink : place.on.muted };
}

export type HardToRead = { name: string; fix?: (section: DraftSection) => DraftSection };
// Every colour someone chose in a section that no longer reads where it is, whatever changed: the colour itself, the
// background, the theme or the accent. `drawn` is the section as the page draws it. Without a fix, no colour would do.
export function hardToRead(section: DraftSection, drawn: PageSection, theme: Theme, colors: Colors): HardToRead[] {
  const found: HardToRead[] = [], { style, buttons, cards, form } = section;
  const reads = (hex: string, behind: string[]) => contrastOn(hex, behind) >= READS;
  const check = (name: string, color: Color | undefined, behind: string[], write: (section: DraftSection, color: Color) => DraftSection) => {
    const hex = color && colorHex(color, colors);
    if (!hex || reads(hex, behind)) return;
    const better = readableOn(hex, behind);
    found.push({ name, ...(reads(better, behind) ? { fix: (current) => write(current, better as Color) } : {}) });
  };
  const columns = (drawn.rows ?? []).flatMap((row) => row.columns.map((column) => ({ column, box: columnBox(drawn, column, theme, colors) })));
  const words = wordsPlace(drawn, theme, colors), boxes = (isPictures(section) ? [] : section.items ?? []).map((_, index) => cardBox(drawn, index, theme, colors).place.behind);
  // Cards without colours of their own take the section's text colour.
  const inherited = [...(cards?.background || cards?.text_color ? [] : boxes.filter((_, index) => !isAccentCard(drawn, index, theme)).flat()), ...columns.filter(({ column: { box } }) => !box?.background && !box?.text_color).flatMap(({ box }) => box.place.behind)];
  if (section.type !== "signup") check("Text colour", style?.text_color, [...words.behind, ...inherited], (current, color) => ({ ...current, style: { ...current.style, text_color: color } }));
  for (const which of ["primary", "secondary"] as const) {
    if (!partsOf(section.type).includes(which) || buttons?.[which]?.hidden) continue;
    check(which === "primary" ? "Main button" : "Second button", buttons?.[which]?.color, buttonBox(buttons?.[which], which, words, colors).behind, (current, color) => ({ ...current, buttons: { ...current.buttons, [which]: { ...current.buttons?.[which], color } } }));
  }
  if (boxes.length) check("Card text", cards?.text_color, boxes.flat(), (current, color) => ({ ...current, cards: { ...current.cards, text_color: color } }));
  if (section.type === "signup") {
    check("Form text", form?.text_color, words.behind, (current, color) => ({ ...current, form: { ...current.form, text_color: color } }));
    check("Form button", form?.button_color, buttonBox({ color: form?.button_color }, "primary", formBox(drawn, theme, colors).place, colors).behind, (current, color) => ({ ...current, form: { ...current.form, button_color: color } }));
  }
  const text = (name: string, doc: Doc | undefined, key: string, write: (section: DraftSection, doc: Doc) => DraftSection) => {
    if (!doc) return;
    const { behind, text: plain } = textPlace(drawn, key, theme, colors);
    let wrong = false, fixable = true;
    const better = mapParagraphs(doc, (block) => ({ ...block, ...(block.content ? { content: block.content.map((node): Inline => {
      const marks = node.type === "text" ? node.marks ?? [] : [], of = (type: ColorMark["type"]) => marks.find((mark) => mark.type === type) as ColorMark | undefined;
      const color = of("color"), highlight = of("highlight");
      if (node.type !== "text" || !(color || highlight)) return node;
      const ink = color ? colorHex(color.attrs.color, colors) : plain, ground = highlight ? [colorHex(highlight.attrs.color, colors)] : behind;
      if (reads(ink, ground)) return node;
      // A chosen colour moves; on a highlight without one, the highlight does.
      const [moved, value] = color ? [color, readableOn(ink, ground)] : [highlight!, readableOn(ground[0], [ink])];
      wrong = true; fixable &&= reads(value, color ? ground : [ink]);
      return { ...node, marks: marks.map((mark): Mark => (mark === moved ? { type: moved.type, attrs: { color: value as Color } } : mark)) };
    }) } : {}) }));
    if (wrong) found.push({ name, ...(fixable ? { fix: (current) => write(current, better) } : {}) });
  };
  text("Words in the heading", section.title_rich, textKey(section.id, "title"), (current, title_rich) => ({ ...current, title_rich }));
  text("Words in the text", section.body_rich, textKey(section.id, "body"), (current, body_rich) => ({ ...current, body_rich }));
  section.items?.forEach((item, index) => {
    const name = `Words in ${itemNoun(section.type)} ${index + 1}`, write = (key: "title_rich" | "text_rich") => (current: DraftSection, doc: Doc) => ({ ...current, items: current.items!.map((row, n) => (n === index ? { ...row, [key]: doc } : row)) });
    text(`${name}'s title`, item.title_rich, textKey(section.id, "title", index), write("title_rich"));
    text(name, item.text_rich, textKey(section.id, "text", index), write("text_rich"));
  });
  for (const { column, box: { place } } of columns) {
    const where = placeName(spotOf(drawn.rows, column.id)!);
    check(`Text colour of the box in ${where}`, column.box?.text_color, place.behind, (current, color) => ({ ...current, rows: setColumn(current.rows!, { ...spotOf(current.rows, column.id)!.column!, box: { ...column.box, text_color: color } }) }));
    for (const element of column.elements) {
      const name = `${ELEMENT_NAMES[element.type]} in ${where}`, set = (values: object) => (current: DraftSection) => ({ ...current, rows: setElement(current.rows!, { ...spotOf(current.rows, element.id)!.element!, ...values }) });
      if (element.type === "heading") text(name, element.title_rich, textKey(section.id, "title", element.id), (current, title_rich) => set({ title_rich })(current));
      if (element.type === "text") text(name, element.text_rich, textKey(section.id, "text", element.id), (current, text_rich) => set({ text_rich })(current));
      if (element.type === "button") check(name, element.color, buttonBox(element, "primary", place, colors).behind, (current, color) => set({ color })(current));
      if (element.type === "icon") check(name, element.color, element.background ? [colorHex(element.background, colors)] : place.behind, (current, color) => set({ color })(current));
    }
  }
  // A gradient from very light to very dark leaves plain text unreadable at one end.
  if (!found.length && style?.background && !reads(words.on.ink, words.behind)) found.push({ name: "Text on this background" });
  return found;
}
// Fixing one colour can move another's ground, so look again until nothing is left to fix.
export function fixContrast(section: DraftSection, find: (section: DraftSection) => HardToRead[]) {
  let next = section;
  for (let tries = 0; tries < 3; tries += 1) next = find(next).reduce((row, { fix }) => (fix ? fix(row) : row), next);
  return next;
}
