import type { PageSection, SectionType } from "../api";
import type { Part } from "../pageContext";
import type { Color, Doc, Inline, Mark, Paragraph } from "../richDoc";
import { buttonBox, cardBox, formBox, isAccentCard, wordsPlace, type ButtonKey, type Place, type Styles } from "../sectionStyles";
import { READS, colorHex, contrastOn, readableOn, type Colors, type Theme } from "../themes";
import { itemNoun, sectionId, type DraftSection } from "./model";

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
const STYLED: Partial<Record<SectionType, (keyof Styles)[]>> = { hero: ["image_style", "buttons"], text_image: ["image_style"], why: ["cards"], how: ["cards"], faq: ["cards"], signup: ["form"] };
const PARTS: Partial<Record<keyof Styles, Part[]>> = { image_style: ["image"], buttons: ["primary", "secondary"], cards: ["cards"], form: ["form"] };
const optionsOf = (type: SectionType): (keyof Styles)[] => ["style", ...(STYLED[type] ?? [])];
export const partsOf = (type: SectionType) => optionsOf(type).flatMap((key) => PARTS[key] ?? []);

type ColorMark = Extract<Mark, { type: "color" | "highlight" }>;
const mapParagraphs = (doc: Doc, change: (block: Paragraph) => Paragraph): Doc => ({ ...doc, content: doc.content.map((block) => (block.type === "paragraph" ? change(block)
  : { ...block, content: block.content.map((item) => ({ ...item, content: item.content.map(change) })) })) });
const unstyled = (doc?: Doc) => doc && mapParagraphs(doc, ({ content }) => ({ type: "paragraph", ...(content ? { content: content.reduce<Inline[]>((out, node) => {
  const last = out[out.length - 1];
  if (node.type !== "text") return [...out, node];
  const marks = node.marks?.filter((mark) => mark.type !== "color" && mark.type !== "highlight") ?? [];
  // Pieces that only differed in colour become one again.
  if (last?.type === "text" && JSON.stringify(last.marks ?? []) === JSON.stringify(marks)) return [...out.slice(0, -1), { ...last, text: last.text + node.text }];
  return [...out, { type: "text", text: node.text, ...(marks.length ? { marks } : {}) }];
}, []) } : {}) }));

// Back to how the theme draws it: one element, or the whole section with its texts. Words, links, bold, italic,
// pictures, alt text, button wording and whether the second button shows are content, and stay.
export function resetStyles(section: DraftSection, part?: Part): DraftSection {
  const image = put(section, "image_style", only(section.image_style, "alt"))!;
  const button = (from: DraftSection, which: ButtonKey) => put(from, "buttons", put(from.buttons, which, only(from.buttons?.[which], "label", "hidden")))!;
  if (part === "image") return image;
  if (part === "primary" || part === "secondary") return button(section, part);
  if (part) return put(section, part, undefined)!;
  const texts = { ...(section.title_rich ? { title_rich: unstyled(section.title_rich) } : {}), ...(section.body_rich ? { body_rich: unstyled(section.body_rich) } : {}),
    ...(section.items ? { items: section.items.map((item) => ({ ...item, ...(item.title_rich ? { title_rich: unstyled(item.title_rich) } : {}), ...(item.text_rich ? { text_rich: unstyled(item.text_rich) } : {}) })) } : {}) };
  return without({ ...button(button(image, "primary"), "secondary"), ...texts }, "style", "cards", "form")!;
}
export const isStyled = (section: DraftSection, part?: Part) => JSON.stringify(resetStyles(section, part)) !== JSON.stringify(section);

// A copied style goes onto any section, as far as that section has the same options. The target keeps its content,
// and its picture's crop, which belongs to that picture.
export function pasteStyles(target: DraftSection, from: DraftSection): DraftSection {
  return optionsOf(target.type).filter((key) => optionsOf(from.type).includes(key)).reduce((next, key) => {
    // The sign-up's words sit on its form, which has a text colour of its own.
    if (key === "style") return put(next, key, target.type === "signup" ? without(from.style, "text_color") : from.style)!;
    if (key === "image_style") return put(next, key, both(without(from.image_style, "alt", "focal"), only(target.image_style, "alt", "focal")))!;
    if (key === "buttons") return put(next, key, (["primary", "secondary"] as const).reduce<Styles["buttons"]>((buttons, which) => put(buttons, which, both(without(from.buttons?.[which], "label", "hidden"), only(target.buttons?.[which], "label", "hidden"))), undefined))!;
    return put(next, key, from[key])!;
  }, target);
}

export function duplicateSection(sections: DraftSection[], id: string): { sections: DraftSection[]; id: string } {
  const at = sections.findIndex((section) => section.id === id), copy = { ...sections[at], id: sectionId(sections[at].type) };
  return { sections: [...sections.slice(0, at + 1), copy, ...sections.slice(at + 1)], id: copy.id };
}

// Where one text sits: what is behind it, and the colour it has when nobody chose one.
export function textPlace(section: PageSection, field: string, item: number | undefined, theme: Theme, colors: Colors) {
  const place: Place = item === undefined ? wordsPlace(section, theme, colors) : cardBox(section, item, theme, colors).place;
  return { behind: place.behind, text: field === "title" ? place.on.ink : place.on.muted };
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
  const words = wordsPlace(drawn, theme, colors), boxes = (section.items ?? []).map((_, index) => cardBox(drawn, index, theme, colors).place.behind);
  // Cards without colours of their own take the section's text colour.
  const inherited = cards?.background || cards?.text_color ? [] : boxes.filter((_, index) => !isAccentCard(drawn, index, theme)).flat();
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
  const text = (name: string, doc: Doc | undefined, field: string, item: number | undefined, write: (section: DraftSection, doc: Doc) => DraftSection) => {
    if (!doc) return;
    const { behind, text: plain } = textPlace(drawn, field, item, theme, colors);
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
  text("Words in the heading", section.title_rich, "title", undefined, (current, title_rich) => ({ ...current, title_rich }));
  text("Words in the text", section.body_rich, "body", undefined, (current, body_rich) => ({ ...current, body_rich }));
  section.items?.forEach((item, index) => {
    const name = `Words in ${itemNoun(section.type)} ${index + 1}`, write = (key: "title_rich" | "text_rich") => (current: DraftSection, doc: Doc) => ({ ...current, items: current.items!.map((row, n) => (n === index ? { ...row, [key]: doc } : row)) });
    text(`${name}'s title`, item.title_rich, "title", index, write("title_rich"));
    text(name, item.text_rich, "text", index, write("text_rich"));
  });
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
