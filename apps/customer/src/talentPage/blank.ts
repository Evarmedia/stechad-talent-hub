import { elementsOf, isEmpty, type PageSection } from "./api";
import type { Align, Color, Doc, Size } from "./richDoc";
import { cardBox, hiddenOnPhones, type ButtonStyle, type CardStyle, type ImageStyle } from "./sectionStyles";
import type { Colors, Radius, Theme } from "./themes";
import { videoPlayer } from "./video";

// The blank section (contract in Evarmedia/stechad-talent-hub#148): rows of columns holding elements, built in the
// editor. What visitors get of it is worked out here once, for the page and for the editor's explanations.
export type Target = { kind: "section"; section_id: string } | { kind: "url"; href: string } | { kind: "email"; address: string };
// The draft names an image by its file; the page gets its address in the same place.
type Pictured = { image_file_id?: string | null; image_url?: string | null; image_style?: ImageStyle };
export type BlankElement = { id: string; phone_hidden?: boolean } & (
  | { type: "heading"; title?: string; title_rich?: Doc; level?: "large" | "small" }
  | { type: "text"; text?: string; text_rich?: Doc }
  | ({ type: "picture"; align?: Align } & Pictured)
  | ({ type: "button"; align?: Align; target?: Target } & Omit<ButtonStyle, "hidden">)
  | ({ type: "video"; video_url?: string; title?: string } & Pictured)
  | { type: "icon"; icon: string; size?: Size; color?: Color; shape?: Radius; background?: Color; align?: Align }
  | { type: "divider"; color?: Color; weight?: "thin" | "thick"; width?: "full" | "short"; align?: Align }
  | { type: "spacer"; size: "s" | "m" | "l" | "xl" });
export type ElementOf<T extends BlankElement["type"]> = Extract<BlankElement, { type: T }>;
export type BlankColumn = { id: string; box?: Omit<CardStyle, "columns">; elements: BlankElement[] };
export type Layout = "one" | "two" | "wide_narrow" | "narrow_wide" | "three" | "four";
export type BlankRow = { id: string; layout: Layout; gap?: "none" | "small" | "normal" | "large"; align?: "top" | "middle" | "bottom"; phone?: "right_first" | "side_by_side"; columns: BlankColumn[] };

// How much of its row each column takes.
export const LAYOUTS: Record<Layout, number[]> = { one: [1], two: [1, 1], wide_narrow: [2, 1], narrow_wide: [1, 2], three: [1, 1, 1], four: [1, 1, 1, 1] };
// A column's box takes the options cards have, so it is drawn as one.
export const columnBox = (section: PageSection, column: BlankColumn, theme: Theme, colors: Colors) => cardBox({ ...section, cards: column.box }, 0, theme, colors);

// The icons an element can have, by their name in lucide. They are drawn by icons.tsx, which loads only where one is used.
export const ICON_NAMES = ["briefcase", "building-2", "house", "store", "factory", "warehouse", "hard-hat", "hammer", "wrench", "paint-roller", "truck", "forklift", "car", "plane",
  "tractor", "sprout", "sun", "zap", "stethoscope", "heart-pulse", "graduation-cap", "book-open", "laptop", "code", "headphones", "phone", "chef-hat", "utensils", "coffee", "scissors", "shopping-cart", "camera",
  "calculator", "banknote", "wallet", "trending-up", "target", "rocket", "lightbulb", "puzzle", "shield-check", "lock", "badge-check", "award", "star", "heart", "handshake", "users", "user-check", "message-circle",
  "mail", "map-pin", "globe", "calendar", "clock", "file-text", "clipboard-check", "circle-check", "baby", "accessibility", "gift", "megaphone"] as const;
export type IconName = (typeof ICON_NAMES)[number];
export const isIcon = (name: string): name is IconName => (ICON_NAMES as readonly string[]).includes(name);

const EMAIL = /^(?=.{1,254}$)[\w.+'-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;
export const isEmail = (address: string) => EMAIL.test(address);
export const anchorOf = (sectionId: string) => `section-${sectionId}`;
export const hrefOf = (target?: Target) => (target?.kind === "section" ? `#${anchorOf(target.section_id)}`
  : target?.kind === "url" ? (/^https?:\/\/\S+$/i.test(target.href) ? target.href : undefined) : target && isEmail(target.address) ? `mailto:${target.address}` : undefined);
// The section a target leads to, among the ones visitors get.
const sectionAt = (target: Target | undefined, shown: PageSection[]) => (target?.kind === "section" ? shown.find(({ id }) => id === target.section_id) : undefined);

// Whether visitors get an element: it is finished, and a button leads somewhere.
export function isShown(element: BlankElement, shown: PageSection[]): boolean {
  switch (element.type) {
    case "heading": return Boolean(element.title?.trim());
    case "text": return Boolean(element.text?.trim());
    case "picture": return Boolean(element.image_url);
    case "video": return Boolean(videoPlayer(element.video_url));
    case "icon": return isIcon(element.icon);
    case "button": return Boolean(element.label?.trim() && (element.target?.kind === "section" ? sectionAt(element.target, shown) : hrefOf(element.target)));
    default: return true;
  }
}
// Phones don't get a button to a section they don't show.
export const offPhones = (element: BlankElement, shown: PageSection[]) => { const at = element.type === "button" && sectionAt(element.target, shown); return Boolean(at && hiddenOnPhones(at)); };
const isSpace = ({ type }: BlankElement) => type === "spacer";
// Whether phones show anything of these elements. Spaces count where there is nothing else.
export const showsOnPhones = (elements: BlankElement[]) => elements.some((element) => !element.phone_hidden && (!isSpace(element) || elements.every(isSpace)));

const BY_COUNT: Layout[] = ["one", "two", "three"];
function pruned(section: PageSection, all: PageSection[]): PageSection | undefined {
  const rows = (section.rows ?? []).flatMap((row): BlankRow[] => {
    const columns = row.columns.flatMap((column): BlankColumn[] => {
      const elements = column.elements.filter((element) => isShown(element, all)).map((element) => (!element.phone_hidden && offPhones(element, all) ? { ...element, phone_hidden: true } : element));
      // A space keeps a column open only where someone put nothing else, not beside what is unfinished.
      return elements.some((element) => !isSpace(element)) || (elements.length > 0 && column.elements.every(isSpace)) ? [{ ...column, elements }] : [];
    });
    if (columns.length === row.columns.length || !columns.length) return columns.length ? [{ ...row, columns }] : [];
    // The columns that are left share the row. "Right column first" was about a column that may be gone.
    const last = row.columns[row.columns.length - 1].id;
    return [{ ...row, layout: BY_COUNT[columns.length - 1], columns, phone: row.phone === "right_first" && !columns.some(({ id }) => id === last) ? undefined : row.phone }];
  });
  const elements = elementsOf(rows);
  if (elements.every(isSpace)) return undefined;
  const next = { ...section, rows, ...(!showsOnPhones(elements) && !hiddenOnPhones(section) ? { style: { ...section.style, phone: { ...section.style?.phone, hidden: true } } } : {}) };
  return JSON.stringify(next) === JSON.stringify(section) ? section : next;
}
// The sections visitors get, without what is unfinished or leads nowhere. Taking one out can leave a button to it with
// nowhere to lead, so it looks again until nothing changes.
export function shownSections(sections: PageSection[]): PageSection[] {
  const next = sections.map((section) => (section.type === "blank" ? pruned(section, sections) : isEmpty(section) ? undefined : section));
  return next.every((section, index) => section === sections[index]) ? sections : shownSections(next.filter((section) => section !== undefined));
}

// Large headings are the section's own. A small one belongs to the large one before it, and stands by itself without one,
// so no level is skipped and nothing hangs under the section above.
export function headingTags(rows: BlankRow[] = []) {
  const tags: Record<string, "h2" | "h3"> = {};
  let title: string | undefined;
  for (const element of elementsOf(rows)) if (element.type === "heading") {
    const large = element.level !== "small";
    tags[element.id] = large || !title ? "h2" : "h3";
    if (large && element.title?.trim()) title ??= element.id;
  }
  return { tags, title };
}
