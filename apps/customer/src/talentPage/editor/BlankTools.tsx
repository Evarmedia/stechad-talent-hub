import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { GripVertical, Plus } from "lucide-react";
import { Popover, PopoverAnchor, PopoverContent } from "@stechad/ui/popover";
import { LAYOUTS, type BlankElement, type Layout } from "../blank";
import { useEditing, type BlankPart } from "../pageContext";
import type { Align } from "../richDoc";
import { pictureBox, sideCss } from "../sectionStyles";
import { ELEMENT_NAMES, STARTERS, placeName, roomFor, spotOf, type ElementType, type Missing, type Starter } from "./blank";
import { onScreen, once } from "./frame";
import { LIMITS } from "./model";
import { LAYOUT_NAMES, elementIcons, layoutPicture, starterPictures } from "./optionPictures";
import { FULL, type Blank } from "./useBlank";

// What the editor draws on the page in a blank section: a "+" where something can go, a handle to drag an element by,
// and a place for each picture, video or icon still to choose. None of it takes room the published page doesn't have.
// Sizes are on-screen ones, whatever the preview's scale.
const ui = (px: number) => `calc(${px}px * var(--ui, 1))`;
const square = (px: number): CSSProperties => ({ width: ui(px), height: ui(px) });
const ring = "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#2563eb]";
const place = `flex w-full items-center justify-center border-2 border-dashed bg-white font-semibold text-[#1d4ed8] hover:border-[#2563eb] hover:bg-[#eff6ff] ${ring}`;

type Props = { blank: Blank; part: BlankPart; missing: (element: BlankElement) => Missing | undefined; children?: ReactNode };
function Add({ blank, section, column, at, shown, top, label }: { blank: Blank; section: string; column: string; at: number; shown: boolean; top: string; label: string }) {
  // Under a pointer it shows wherever something can go; for the keyboard, only around what is picked. At the side, it
  // leaves the words in sight.
  return <button type="button" data-tools data-add data-small data-hover={shown ? undefined : ""} aria-label={label} title={label.split(" the ")[0]} tabIndex={shown ? undefined : -1} aria-hidden={!shown || undefined} onClick={(event) => blank.ask(event.currentTarget, section, at, column)}
    className={`absolute left-full z-30 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-0 bg-[#2563eb] p-0 text-white shadow-[0_0_0_2px_#fff,0_2px_8px_rgb(0_0_0/0.25)] hover:bg-[#1d4ed8] ${ring}`} style={{ ...square(24), top }}><Plus style={square(16)} aria-hidden /></button>;
}
const Tag = ({ children }: { children: ReactNode }) => <span aria-hidden className="pointer-events-none absolute left-0 z-20 whitespace-nowrap bg-[#2563eb] font-semibold leading-tight text-white" style={{ bottom: "100%", marginBottom: ui(7), padding: `${ui(2)} ${ui(7)}`, borderRadius: ui(4), fontSize: ui(12) }}>{children}</span>;
const Note = ({ children, align = "left", className = "" }: { children: ReactNode; align?: Align; className?: string }) => <p className={`w-fit max-w-full border border-dashed border-[#94a3b8] bg-white font-medium leading-snug text-[#334155] ${className}`} style={{ ...sideCss(align), textAlign: align, marginTop: ui(8), padding: `${ui(4)} ${ui(8)}`, borderRadius: ui(6), fontSize: ui(12) }}>{children}</p>;

function AroundElement({ blank, part: { section, row, column, element }, missing, children }: Props) {
  const edit = useEditing()!, index = column!.elements.findIndex(({ id }) => id === element!.id), last = index === column!.elements.length - 1, here = edit.picked === section.id && edit.inside === element!.id;
  const { drag } = blank, name = ELEMENT_NAMES[element!.type], problem = missing(element!), Icon = elementIcons[element!.type], where = placeName(spotOf(section.rows, element!.id)!);
  const moving = drag?.id === element!.id, from = drag && column!.elements.findIndex(({ id }) => id === drag.id), to = drag?.to?.column === column!.id && !(from! >= 0 && (drag.to.gap === from || drag.to.gap === from! + 1)) ? drag.to.gap : -1;
  const line = (top: string) => <span aria-hidden className="absolute inset-x-0 z-30 -translate-y-1/2 rounded-full bg-[#2563eb] shadow-[0_0_0_2px_#fff]" style={{ height: ui(4), top }} />;
  // Halfway to its neighbours; the two buttons of a low element stay clear of each other.
  const above = "-8px", below = "calc(100% + 8px)", add = { blank, section: section.id, column: column!.id };
  const ask = problem?.ask && element!.type !== "icon" ? <button type="button" data-tools onClick={() => blank.fill(section.id, element!)} className={`${place} aspect-[4/3] flex-col ${element!.type === "video" ? "!aspect-video" : LAYOUTS[row!.layout].length === 1 ? "!aspect-[21/9]" : ""}`} style={{ ...("image_style" in element! ? pictureBox(element, undefined, true) : {}), ...("align" in element! ? sideCss(element.align) : {}), gap: ui(6), padding: ui(8), borderRadius: ui(8), fontSize: ui(13), borderColor: "#94a3b8" }}>
    <Icon style={square(24)} strokeWidth={1.75} aria-hidden /><span>{problem.ask}<span className="sr-only"> in {where}</span></span></button>
    : problem?.ask && <span className="flex" style={{ justifyContent: { left: undefined, center: "center", right: "flex-end" }[("align" in element! && element.align) || "left"] }}><button type="button" data-tools onClick={() => blank.fill(section.id, element!)} className={`${place} !w-auto`} style={{ gap: ui(5), padding: `${ui(6)} ${ui(8)}`, borderRadius: ui(8), fontSize: ui(12), borderColor: "#94a3b8" }}><Icon className="shrink-0" style={square(16)} strokeWidth={1.75} aria-hidden />{problem.ask}<span className="sr-only"> in {where}</span></button></span>;
  return <><div className={`${element!.phone_hidden ? "max-sm:hidden" : ""} ${moving ? "opacity-40" : ""}`}>{ask || children}</div>
    {element!.phone_hidden && <Note align="center" className="sm:hidden">{name} is hidden on phones</Note>}
    {/* A text without words already asks for them in its own place. */}
    {element!.type === "button" && problem && <Note align={element!.align} className={problem.phones ? "sm:hidden" : ""}>{problem.phones ? "Phones don't show this button" : "Visitors don't see this button"}: {problem.why[0].toLowerCase() + problem.why.slice(1, -1)}</Note>}
    {to === index && line(above)}{last && to === index + 1 && line(below)}
    <span aria-hidden data-tools data-small data-hover={here && !moving ? undefined : ""} title="Drag to move" onPointerDown={(event) => blank.startDrag(event, section.id, element!.id)} onClick={() => blank.pickHere(section.id, element!.id)} className={`absolute right-full top-0 z-30 flex touch-none select-none ${moving ? "cursor-grabbing" : "cursor-grab"}`} style={{ paddingRight: ui(5) }}>
      <span className="flex items-center justify-center border border-[#cbd5e1] bg-white text-[#475569] shadow-sm" style={{ width: ui(16), height: ui(26), borderRadius: ui(4) }}><GripVertical style={square(14)} /></span></span>
    {!drag && <>{!(here && edit.typing) && <Add {...add} at={index} shown={here} top={`min(${above}, 50% - ${ui(14)})`} label={`Add an element above the ${name.toLowerCase()} in ${where}`} />}<Add {...add} at={index + 1} shown={here} top={`max(${below}, 50% + ${ui(14)})`} label={`Add an element below the ${name.toLowerCase()} in ${where}`} /></>}
  </>;
}

export function Around({ children, ...props }: Props) {
  const edit = useEditing()!, { blank, part: { section, row, column, element } } = props, picked = edit.picked === section.id, spot = spotOf(section.rows, column?.id ?? row?.id);
  if (element) return <AroundElement {...props}>{children}</AroundElement>;
  if (column) return <>
    {!column.elements.length && <button type="button" data-tools data-add onClick={(event) => blank.ask(event.currentTarget, section.id, 0, column.id)} className={`${place} flex-1 flex-col`} style={{ minHeight: ui(96), gap: ui(4), padding: ui(6), borderRadius: ui(8), fontSize: ui(13), ...(blank.drag?.to?.column === column.id ? { borderColor: "#2563eb", borderStyle: "solid", background: "#eff6ff" } : { borderColor: "#94a3b8" }) }}>
      <Plus style={square(20)} aria-hidden /><span>Add an element<span className="sr-only"> to {placeName(spot!)}</span></span></button>}
    {picked && edit.inside === column.id && <Tag>{row!.columns.length > 1 ? `Column ${spot!.c! + 1}` : "Column"}</Tag>}</>;
  if (row) return picked && edit.inside === row.id ? <Tag>Row {spot!.r + 1}</Tag> : null;
  const count = section.rows?.length ?? 0, add = (style: string, children: ReactNode, css: CSSProperties) => <button type="button" data-tools data-add={count ? undefined : ""} data-add-row onClick={(event) => blank.ask(event.currentTarget, section.id, count)} className={style} style={css}><Plus style={square(16)} aria-hidden />{children}</button>;
  if (!count) return add(place, "Add a row", { minHeight: ui(96), gap: ui(4), borderRadius: ui(8), fontSize: ui(13), borderColor: "#94a3b8" });
  // Under the section's edge, clear of the "+" of what is last in it.
  return picked && !blank.drag && count < LIMITS.rows ? add(`absolute left-1/2 top-full z-30 flex -translate-x-1/2 items-center whitespace-nowrap rounded-full border-0 bg-[#2563eb] font-semibold text-white shadow-[0_0_0_2px_#fff,0_2px_8px_rgb(0_0_0/0.25)] hover:bg-[#1d4ed8] ${ring}`, "Add row", { marginTop: ui(6), height: ui(30), gap: ui(4), padding: `0 ${ui(14)} 0 ${ui(10)}`, fontSize: ui(13) }) : null;
}

const tile = "flex h-full w-full rounded-md border-0 bg-transparent p-2 text-left text-sm font-medium text-text-main hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary";
const Pictures = <T extends string>({ names, picture, onPick }: { names: Record<T, string>; picture: (value: T) => ReactNode; onPick: (value: T) => void }) => <ul className="grid grid-cols-3 gap-1">{(Object.keys(names) as T[]).map((value) => <li key={value}>
  <button type="button" onClick={() => onPick(value)} className={`${tile} flex-col gap-2 !text-xs`}><span className="block w-full rounded border border-border bg-background px-2 py-1.5 text-primary">{picture(value)}</span>{names[value]}</button></li>)}</ul>;
export const LayoutPicker = ({ onPick }: { onPick: (layout: Layout) => void }) => <Pictures names={LAYOUT_NAMES} picture={layoutPicture} onPick={onPick} />;
export const StarterPicker = ({ onPick }: { onPick: (starter: Starter) => void }) => <Pictures names={STARTERS} picture={(starter) => starterPictures[starter]} onPick={onPick} />;

// The one picker every "+" opens, over the window rather than inside the scaled page.
export function Picker({ blank }: { blank: Blank }) {
  const { adding } = blank, last = useRef(adding), escaped = useRef(false), box = useRef<DOMRect>();
  if (adding) last.current = adding;
  // The preview can be an iframe, whose places count from its own corner. A "+" that is gone keeps its last place while this closes.
  const [anchor] = useState(() => ({ current: { getBoundingClientRect: () => {
    const button = last.current!.anchor;
    if (button.isConnected) { const { left, right, top, bottom } = button.getBoundingClientRect(), start = onScreen(button, { left, top, bottom }), end = onScreen(button, { left: right, top, bottom }); box.current = new DOMRect(start.left, start.top, end.left - start.left, start.bottom - start.top); }
    return box.current!;
  } } }));
  const now = last.current;
  if (!now) return null;
  const elements = Boolean(now.column), full = elements && !roomFor(blank.rowsOf(now.section));
  return <Popover open={Boolean(adding)} onOpenChange={(open) => { if (!open) blank.close(); }}><PopoverAnchor virtualRef={anchor} />
    <PopoverContent onClickCapture={once} aria-label={elements ? "Choose an element to add" : "Choose a layout for the row"} sideOffset={8} collisionPadding={12} updatePositionStrategy="always" className={`max-h-[var(--radix-popover-content-available-height)] overflow-y-auto p-2 ${elements ? "w-64" : "w-80"}`}
      onEscapeKeyDown={() => { escaped.current = true; }} onCloseAutoFocus={(event) => { event.preventDefault(); if (escaped.current) now.anchor.focus(); escaped.current = false; }}>
      {full ? <p className="p-2 text-sm">{FULL}</p> : elements ? <ul className="grid grid-cols-2 gap-1">{(Object.keys(ELEMENT_NAMES) as ElementType[]).map((type) => { const Icon = elementIcons[type];
        return <li key={type}><button type="button" onClick={() => blank.add(type)} className={`${tile} items-center gap-2.5`}><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary"><Icon className="h-4 w-4" aria-hidden /></span>{ELEMENT_NAMES[type]}</button></li>; })}</ul>
        : <LayoutPicker onPick={blank.addRow} />}
    </PopoverContent></Popover>;
}
