import { useEffect, useRef, useState, type RefObject } from "react";
import { elementsOf } from "../api";
import type { BlankElement, BlankRow, Layout } from "../blank";
import { textKey } from "../pageContext";
import type { Colors } from "../themes";
import { ELEMENT_NAMES, changeLayout, duplicate, insertElement, moveElement, newElement, newRow, placeName, remove, roomFor, setElement, setRow, spotOf, stepElement, type ElementType, type Way } from "./blank";
import type { ChooseImage } from "./controls";
import { hold } from "./history";
import { LIMITS, move, type Draft, type DraftSection } from "./model";
import { LAYOUT_NAMES } from "./optionPictures";
import { useDrag } from "./useDrag";

// Every action inside a blank section, from the page or the panel: it changes the draft, picks what it leaves, says
// aloud what happened and puts the focus where the person goes on.
export type Blank = ReturnType<typeof useBlank>;
type Rows = BlankRow[];
const nameOf = (rows: Rows, id: string) => { const spot = spotOf(rows, id)!; return spot.element ? ELEMENT_NAMES[spot.element.type] : "Row"; };
const where = (rows: Rows, id: string) => { const place = placeName(spotOf(rows, id)!, true); return `${place[0].toUpperCase()}${place.slice(1)}.`; };
export const FULL = `This section has all ${LIMITS.elements} elements it can have. Delete one to make room for another.`;
export const FULL_ROWS = `This section has all ${LIMITS.rows} rows it can have.`;

export function useBlank({ draft, edit, open, write, choose, panel, inPage }: {
  draft: Draft | null; edit: (change: (draft: Draft) => Draft, group?: string) => void; choose: ChooseImage;
  // Picks something inside a section, or the section itself, and shows its options.
  open: (section: string, inside: string, panel?: boolean) => void;
  // Starts editing a text on the page.
  write: (key: string) => void;
  panel: RefObject<HTMLElement>; inPage: (selector: string) => Element[];
}) {
  // The "+" that was pressed, and what it adds to: a column, or without one the section's rows.
  const [adding, setAdding] = useState<{ anchor: HTMLElement; section: string; column?: string; at: number } | null>(null);
  const [copied, setCopied] = useState<{ element: BlankElement; colors: Colors } | null>(null);
  const [said, setSaid] = useState("");
  // The same words twice in a row are only read out again when they differ.
  const say = (text: string) => setSaid((now) => (now === text ? `${text}\u00a0` : text));
  // Focus moves once the change is drawn.
  const next = useRef<() => void>();
  useEffect(() => { const run = next.current; next.current = undefined; run?.(); });
  const focusPanel = (selector = "[data-panel-title]") => [selector, "[data-panel-title]"].map((one) => panel.current?.querySelector<HTMLElement>(one)).find(Boolean)?.focus();

  const rowsOf = (section: string) => draft?.sections.find(({ id }) => id === section)?.rows ?? [];
  const change = (section: string, make: (rows: Rows) => Rows, group?: string) => edit((current) => ({ ...current, sections: current.sections.map((row) => (row.id === section ? { ...row, rows: make(row.rows ?? []) } : row)) }), group);
  const pick = (section: string, id: string) => { open(section, id); next.current = () => focusPanel(); };
  // What a new element needs first: its picture, or its first field.
  const begin = (section: string, { id, type }: BlankElement, group?: string) => {
    focusPanel(type === "picture" || type === "divider" || type === "spacer" ? undefined : "[data-group=content] input");
    if (type === "picture") choose((image_file_id) => { if (image_file_id) change(section, (rows) => setElement(rows, { ...spotOf(rows, id)!.element!, image_file_id } as BlankElement), group); });
  };
  const { drag, start } = useDrag((section, id, { column, gap }) => {
    const rows = rowsOf(section), moved = moveElement(rows, id, column, gap);
    if (moved !== rows) { change(section, () => moved); say(`${nameOf(moved, id)} moved. ${where(moved, id)}`); }
    open(section, id, false);
  });

  return {
    adding, copied, said, drag, startDrag: start, rowsOf, pick, pickHere: open,
    set: (section: string, element: BlankElement, group?: string) => change(section, (rows) => setElement(rows, element), group),
    change,
    ask: (anchor: HTMLElement, section: string, at: number, column?: string) => setAdding({ anchor, section, column, at }),
    close: () => setAdding(null),
    add: (type: ElementType) => {
      const { section, column, at } = adding!, rows = rowsOf(section), element = newElement(type, rows, signupOf(draft!)), added = insertElement(rows, column!, at, element), group = hold();
      change(section, () => added, group); setAdding(null); say(`${ELEMENT_NAMES[type]} added. ${where(added, element.id)}`);
      if (type === "heading" || type === "text") { open(section, element.id, false); write(textKey(section, type === "heading" ? "title" : "text", element.id)); }
      else { open(section, element.id); next.current = () => begin(section, element, group); }
    },
    fill: (section: string, element: BlankElement) => { open(section, element.id); next.current = () => begin(section, element); },
    addRow: (layout: Layout) => {
      const { section, at } = adding!, row = newRow(layout), rows = rowsOf(section), added = [...rows.slice(0, at), row, ...rows.slice(at)];
      change(section, () => added); setAdding(null); say(`Row added. ${where(added, row.id)}`);
      open(section, row.id, false); next.current = () => (inPage(`[data-inside="${row.id}"] [data-add]`)[0] as HTMLElement | undefined)?.focus();
    },
    // A new section starts at its first "+", or in its options when a starter already put elements in it.
    startSection: ({ id, rows }: DraftSection) => { next.current = () => { const first = !elementsOf(rows).length && inPage(`[data-section="${id}"] [data-add]`)[0] as HTMLElement | undefined; if (first) first.focus(); else focusPanel(); }; },
    step: (section: string, id: string, way: Way) => {
      const rows = rowsOf(section), { element, r } = spotOf(rows, id)!, moved = element ? stepElement(rows, id, way) : move(rows, r, r + (way === "up" ? -1 : 1));
      if (moved === rows) say(`${nameOf(rows, id)} can't move further ${way}.`);
      else { change(section, () => moved); say(`${nameOf(moved, id)} moved. ${where(moved, id)}`); }
    },
    canStep: (section: string, id: string, way: Way) => { const rows = rowsOf(section), { element, r } = spotOf(rows, id)!; return element ? stepElement(rows, id, way) !== rows : way === "up" ? r > 0 : r < rows.length - 1; },
    // Why a row or an element can't be copied, if it can't.
    noCopy: (section: string, id: string) => { const rows = rowsOf(section), { element, row } = spotOf(rows, id)!; return !element && rows.length >= LIMITS.rows ? FULL_ROWS : roomFor(rows, element ? 1 : elementsOf([row]).length) ? undefined : element ? FULL : `A copy of this row would take the section past ${LIMITS.elements} elements.`; },
    duplicate: (section: string, id: string) => { const copy = duplicate(rowsOf(section), id); change(section, () => copy.rows); open(section, copy.id); say(`${nameOf(copy.rows, copy.id)} duplicated. ${where(copy.rows, copy.id)}`); },
    remove: (section: string, id: string) => { const rows = rowsOf(section), left = remove(rows, id); change(section, () => left.rows); say(`${nameOf(rows, id)} deleted.`); pick(section, left.id); },
    setLayout: (section: string, row: BlankRow, layout: Layout) => {
      const now = changeLayout(row, layout), last = now.columns.length, moved = elementsOf([{ ...row, columns: row.columns.slice(last) }]).length;
      change(section, (rows) => setRow(rows, now)); say(`Layout changed to ${LAYOUT_NAMES[layout].toLowerCase()}.${moved ? ` ${moved} ${moved === 1 ? "element" : "elements"} moved to the bottom of column ${last}.` : ""}`);
    },
    copy: (element: BlankElement, colors: Colors) => { setCopied({ element, colors }); say(`Style copied. Pick another ${ELEMENT_NAMES[element.type].toLowerCase()} and choose Paste style.`); },
    say,
  };
}
export const signupOf = ({ sections }: Draft) => sections.find(({ type }) => type === "signup")?.id ?? "";
