import { elementsOf, type PageSection } from "../api";
import { LAYOUTS, hrefOf, isEmail, isIcon, offPhones, type BlankColumn, type BlankElement, type BlankRow, type Layout } from "../blank";
import { hiddenOnPhones } from "../sectionStyles";
import { videoPlayer } from "../video";
import { LIMITS, imageUrl, isWebLink, mapColumns, mapElements, sectionName, type Draft, type DraftSection, type MediaFile } from "./model";

// Building a blank section, as plain functions on its rows. What an action leaves as it was comes back as the same object.
export const ELEMENT_NAMES: Record<BlankElement["type"], string> = { heading: "Heading", text: "Text", picture: "Picture", button: "Button", video: "Video", icon: "Icon", divider: "Divider", spacer: "Spacer" };
export type ElementType = BlankElement["type"];
type Rows = BlankRow[];
const newId = (kind: string) => `${kind}-${Math.random().toString(36).slice(2, 10)}`;
// An icon nobody chose yet has a name no page knows, so visitors never see it.
export const NO_ICON = "none";

// Where a row, column or element is, by its id.
export type Spot = { row: BlankRow; r: number; column?: BlankColumn; c?: number; element?: BlankElement; e?: number };
export function spotOf(rows: Rows = [], id: string | undefined): Spot | undefined {
  for (const [r, row] of rows.entries()) {
    if (row.id === id) return { row, r };
    for (const [c, column] of row.columns.entries()) {
      if (column.id === id) return { row, r, column, c };
      const e = column.elements.findIndex((element) => element.id === id);
      if (e >= 0) return { row, r, column, c, element: column.elements[e], e };
    }
  }
}
export function placeName({ row, r, c, column, e }: Spot, whole = false) {
  return [`row ${r + 1}`, c !== undefined && row.columns.length > 1 && `column ${c + 1}`, whole && e !== undefined && `${e + 1} of ${column!.elements.length}`].filter(Boolean).join(", ");
}
// The words that tell one element from the next in a list.
export const wordsOf = (element: BlankElement) => (element.type === "heading" || element.type === "video" ? element.title : element.type === "text" ? element.text : element.type === "button" ? element.label : element.type === "picture" ? element.image_style?.alt : undefined)?.trim().replace(/\s+/g, " ");

export const setRow = (rows: Rows, next: BlankRow) => rows.map((row) => (row.id === next.id ? next : row));
export const setColumn = (rows: Rows, next: BlankColumn) => mapColumns(rows, (column) => (column.id === next.id ? next : column));
export const setElement = (rows: Rows, next: BlankElement) => mapElements(rows, (element) => (element.id === next.id ? next : element));
export const insertElement = (rows: Rows, columnId: string, index: number, element: BlankElement) => mapColumns(rows, (column) => (column.id === columnId ? { ...column, elements: [...column.elements.slice(0, index), element, ...column.elements.slice(index)] } : column));
const without = (rows: Rows, id: string) => mapColumns(rows, (column) => (column.elements.some((element) => element.id === id) ? { ...column, elements: column.elements.filter((element) => element.id !== id) } : column));

// Puts an element at a gap of a column, counted from the top as the column is now.
export function moveElement(rows: Rows, id: string, columnId: string, gap: number): Rows {
  const { element, column, e } = spotOf(rows, id)!, same = column!.id === columnId;
  return same && (gap === e || gap === e! + 1) ? rows : insertElement(without(rows, id), columnId, same && gap > e! ? gap - 1 : gap, element!);
}
export type Way = "up" | "down" | "left" | "right";
// One step: within its column, then on to the row above or below; or to the column beside it, at the same height.
export function stepElement(rows: Rows, id: string, way: Way): Rows {
  const { row, r, column, c, e } = spotOf(rows, id)!;
  if (way === "left" || way === "right") { const beside = row.columns[c! + (way === "left" ? -1 : 1)]; return beside ? moveElement(rows, id, beside.id, Math.min(e!, beside.elements.length)) : rows; }
  if (way === "up" && e! > 0) return moveElement(rows, id, column!.id, e! - 1);
  if (way === "down" && e! < column!.elements.length - 1) return moveElement(rows, id, column!.id, e! + 2);
  const next = rows[r + (way === "up" ? -1 : 1)], into = next?.columns[Math.min(c!, next.columns.length - 1)];
  return into ? moveElement(rows, id, into.id, way === "up" ? into.elements.length : 0) : rows;
}

// Fewer columns: what was in the others goes to the bottom of the last one left, in order.
export function changeLayout(row: BlankRow, layout: Layout): BlankRow {
  const count = LAYOUTS[layout].length, kept = row.columns.slice(0, count), extra = row.columns.slice(count).flatMap(({ elements }) => elements);
  if (layout === row.layout) return row;
  return { ...row, layout, columns: [...(extra.length ? [...kept.slice(0, -1), { ...kept[count - 1], elements: [...kept[count - 1].elements, ...extra] }] : kept), ...LAYOUTS[layout].slice(row.columns.length).map(() => newColumn())] };
}
const newColumn = (elements: BlankElement[] = [], box?: BlankColumn["box"]): BlankColumn => ({ id: newId("column"), ...(box ? { box } : {}), elements });
export const newRow = (layout: Layout, columns = LAYOUTS[layout].map(() => newColumn()), options: Partial<BlankRow> = {}): BlankRow => ({ id: newId("row"), layout, ...options, columns });

const copyElement = (element: BlankElement) => ({ ...element, id: newId(element.type) });
const copyRow = (row: BlankRow): BlankRow => ({ ...row, id: newId("row"), columns: row.columns.map((column) => ({ ...column, id: newId("column"), elements: column.elements.map(copyElement) })) });
export const copyRows = (rows: Rows) => rows.map(copyRow);
// Copies a row or an element to just after it, and answers with the copy's id.
export function duplicate(rows: Rows, id: string): { rows: Rows; id: string } {
  const { row, r, column, element, e } = spotOf(rows, id)!;
  if (element) { const copy = copyElement(element); return { rows: insertElement(rows, column!.id, e! + 1, copy), id: copy.id }; }
  const copy = copyRow(row);
  return { rows: [...rows.slice(0, r + 1), copy, ...rows.slice(r + 1)], id: copy.id };
}
// Takes a row or an element away, and answers with what is picked instead: the next one, the one before, or what held it.
export function remove(rows: Rows, id: string): { rows: Rows; id: string } {
  const { r, column, element, e } = spotOf(rows, id)!, list: { id: string }[] = element ? column!.elements : rows, at = element ? e! : r;
  return { rows: element ? without(rows, id) : rows.filter((row) => row.id !== id), id: (list[at + 1] ?? list[at - 1] ?? column)?.id ?? "" };
}

// What a new element starts as. Its place asks for what is missing; nothing is written for anyone. A button starts out
// leading to the sign-up, where a talent page wants people to go. The first heading is the section's own.
export function newElement(type: ElementType, rows: Rows, signup: string): BlankElement {
  const id = newId(type);
  switch (type) {
    case "heading": return { id, type, title: "", ...(elementsOf(rows).some((element) => element.type === "heading" && element.level !== "small") ? { level: "small" } : {}) };
    case "text": return { id, type, text: "" };
    case "picture": return { id, type, image_file_id: null };
    case "video": return { id, type, video_url: "", image_file_id: null };
    case "button": return { id, type, target: { kind: "section", section_id: signup } };
    case "icon": return { id, type, icon: NO_ICON };
    case "divider": return { id, type };
    case "spacer": return { id, type, size: "m" };
  }
}
export const STARTERS = { picture_text: "Picture and text", icons: "Three icons with text", boxes: "Two boxes side by side", heading_button: "Heading with a button", pictures: "Picture row", video_text: "Video with text" };
export type Starter = keyof typeof STARTERS;
export function starterRows(starter: Starter, signup: string): Rows {
  const small = (): BlankElement => ({ id: newId("heading"), type: "heading", title: "", level: "small" }), of = (type: ElementType) => newElement(type, [], signup);
  const centred = { type: "doc" as const, content: [{ type: "paragraph" as const, attrs: { align: "center" as const } }] };
  switch (starter) {
    case "picture_text": return [newRow("two", [newColumn([of("picture")]), newColumn([of("heading"), of("text")])], { align: "middle" })];
    case "icons": return [newRow("one", [newColumn([of("heading")])]), newRow("three", [0, 1, 2].map(() => newColumn([of("icon"), small(), of("text")])))];
    case "boxes": return [newRow("two", [0, 1].map(() => newColumn([small(), of("text")], { border: "line" })))];
    case "heading_button": return [newRow("one", [newColumn([{ ...of("heading"), title_rich: centred } as BlankElement, { ...of("button"), align: "center" } as BlankElement])])];
    case "pictures": return [newRow("three", [0, 1, 2].map(() => newColumn([of("picture")])), { gap: "small", phone: "side_by_side" })];
    case "video_text": return [newRow("wide_narrow", [newColumn([of("video")]), newColumn([of("heading"), of("text")])], { align: "middle" })];
  }
}
export const roomFor = (rows: Rows, elements = 1) => elementsOf(rows).length + elements <= LIMITS.elements;

// An address someone hasn't finished stays in the editor and is left out of what is sent.
const finishedAddress = (element: BlankElement) => (element.type === "video" ? !element.video_url || Boolean(videoPlayer(element.video_url))
  : element.type !== "button" || !element.target || element.target.kind === "section" || (element.target.kind === "url" ? isWebLink(element.target.href) : isEmail(element.target.address)));
export function toSend(draft: Draft): Draft {
  if (draft.sections.every((section) => elementsOf(section.rows).every(finishedAddress))) return draft;
  const finish = (element: BlankElement): BlankElement => { if (finishedAddress(element)) return element; if (element.type === "video") return { ...element, video_url: "" }; const { target: _half, ...rest } = element as Extract<BlankElement, { type: "button" }>; return rest; };
  return { ...draft, sections: draft.sections.map((section) => (section.rows ? { ...section, rows: mapElements(section.rows, finish) } : section)) };
}

// Why visitors don't see an element, in words for the person editing. `shown` holds the sections visitors get. An
// element nobody filled in yet has something to `ask` for. With `phones`, only phones leave it out.
export type Missing = { ask?: string; why: string; phones?: boolean };
export function missing(element: BlankElement, sections: DraftSection[], shown: PageSection[], media: MediaFile[]): Missing | undefined {
  switch (element.type) {
    case "heading": case "text": return wordsOf(element) ? undefined : { why: "Nothing is written here yet." };
    case "picture": return imageUrl(media, element.image_file_id) ? undefined : { ask: "Choose a picture", why: element.image_file_id ? "This picture isn't in your library any more." : "No picture is chosen yet." };
    case "video": return videoPlayer(element.video_url) ? undefined : { ask: "Add a video link", why: element.video_url ? "Its link isn't one YouTube or Vimeo video." : "It has no link yet." };
    case "icon": return isIcon(element.icon) ? undefined : { ask: "Choose an icon", why: element.icon === NO_ICON ? "No icon is chosen yet." : "This icon isn't available any more." };
    case "button": {
      const { label, target } = element;
      if (!label?.trim()) return { why: "It has no wording yet." };
      if (target?.kind !== "section") return hrefOf(target) && finishedAddress(element) ? undefined : { why: target ? `Its ${target.kind === "url" ? "web" : "email"} address isn't finished.` : "It doesn't lead anywhere yet." };
      const to = sections.find(({ id }) => id === target.section_id), name = to && `“${sectionName(to)}”`;
      if (!to) return { why: "The section it led to was deleted." };
      if (!to.enabled) return { why: `${name} is hidden.` };
      if (!shown.some(({ id }) => id === to.id)) return { why: `${name} has nothing to show yet.` };
      return offPhones(element, shown) ? { why: hiddenOnPhones(to as PageSection) ? `${name} is hidden on phones.` : `${name} has nothing to show on phones.`, phones: true } : undefined;
    }
  }
}
