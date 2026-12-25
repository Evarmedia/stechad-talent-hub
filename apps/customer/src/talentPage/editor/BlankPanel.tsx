import { Fragment, useId, useState, type MouseEvent, type ReactNode } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronRight, ClipboardPaste, Copy, CopyPlus, EyeOff, MoreHorizontal, Plus, RotateCcw, Smartphone, Trash2, type LucideIcon } from "lucide-react";
import { Accordion } from "@stechad/ui/accordion";
import { Button } from "@stechad/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@stechad/ui/dropdown-menu";
import { Input } from "@stechad/ui/input";
import { Label } from "@stechad/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@stechad/ui/toggle-group";
import { elementsOf, type PageSection } from "../api";
import { ICON_NAMES, columnBox, hrefOf, isIcon, type BlankColumn, type BlankElement, type BlankRow, type ElementOf } from "../blank";
import PageIcon from "../icons";
import { textKey } from "../pageContext";
import { hiddenOnPhones, placeOn, type ButtonStyle, type Place } from "../sectionStyles";
import { colorHex } from "../themes";
import { ButtonStyleFields, CardFields, HardToRead, ImageFields, type PanelGroup, type Props as SectionProps, type TextField } from "./SectionPanel";
import { ELEMENT_NAMES, placeName, roomFor, setColumn, setRow, spotOf, wordsOf, type Missing, type Spot, type Way } from "./blank";
import { Choice, ColorField, Fold, Help, LineField } from "./controls";
import { once } from "./frame";
import { iconLabel, matchesIcon } from "./iconWords";
import { LIMITS, completed, isWebLink, sectionName, type DraftSection } from "./model";
import { LAYOUT_NAMES, choices, cornersOf, elementIcons } from "./optionPictures";
import { isElementStyled, keepColors, pasteElement, put, resetElement } from "./styling";
import { FULL, FULL_ROWS, type Blank } from "./useBlank";

// The options of a blank section: its rows as an outline, and of one row, column or element in it.
type Props = Omit<SectionProps, "problems"> & {
  blank: Blank; sections: DraftSection[]; shown: PageSection[]; missing: (element: BlankElement) => Missing | undefined; text: TextField;
};
const focusRing = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary";
const iconButton = `inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border-0 bg-transparent text-text-muted hover:bg-muted hover:text-text-main aria-disabled:cursor-not-allowed aria-disabled:opacity-30 ${focusRing}`;
const Tool = ({ icon: Icon, label, off, onClick }: { icon: LucideIcon; label: string; off?: boolean; onClick: (event: MouseEvent) => void }) => <button type="button" className={iconButton} aria-label={label} title={label} aria-disabled={off || undefined} onClick={onClick}><Icon className="h-4 w-4" aria-hidden /></button>;
const noProblems = { found: [], tried: false };

// Everything in the section, in reading order: the way in without a mouse, and an overview of what visitors won't see.
export function Outline({ blank, section, missing, onChange }: Pick<Props, "blank" | "section" | "missing" | "onChange">) {
  const rows = section.rows ?? [], full = !roomFor(rows), pick = (id: string) => blank.pick(section.id, id);
  const add = (column: BlankColumn) => { const place = placeName(spotOf(rows, column.id)!); return <button type="button" className={iconButton} aria-label={`Add an element to ${place}`} title="Add an element" onClick={(event) => blank.ask(event.currentTarget, section.id, column.elements.length, column.id)}><Plus className="h-4 w-4" aria-hidden /></button>; };
  const entry = (id: string, children: ReactNode, style = "") => <button type="button" onClick={() => pick(id)} className={`flex min-h-8 min-w-0 flex-1 items-center gap-2 rounded-md border-0 bg-transparent px-1.5 py-1 text-left text-sm text-text-main hover:bg-muted ${focusRing} ${style}`}>{children}</button>;
  const list = ({ elements }: BlankColumn) => elements.length > 0 && <ul>{elements.map((element) => { const Icon = elementIcons[element.type], problem = missing(element);
    return <li key={element.id} className="flex">{entry(element.id, <><Icon className="h-3.5 w-3.5 shrink-0 text-text-muted" aria-hidden /><span className="shrink-0">{ELEMENT_NAMES[element.type]}</span><span className="truncate text-xs text-text-muted">{wordsOf(element)}</span>
      {problem && <span className="ml-auto shrink-0 text-text-muted" title={problem.why}><EyeOff className="h-3.5 w-3.5" aria-hidden /><span className="sr-only">, {problem.phones ? "not shown on phones" : "not shown to visitors"}</span></span>}</>)}</li>; })}</ul>;
  return <>
    <LineField at={`${section.id}.name`} label="Name (optional)" value={section.name} maxLength={LIMITS.name} problems={noProblems} help="For your section list. Visitors never see it." onChange={(name, group) => onChange(put(section, "name", name.trim() ? name : undefined)!, group)} />
    <div><p id="blank-rows" className="mb-1 text-sm">Rows</p>
      <ul aria-labelledby="blank-rows" className="space-y-1.5">{rows.map((row, index) => <li key={row.id} className="rounded-md border border-border p-1">
        <div className="flex items-center">{entry(row.id, <>Row {index + 1}<span className="truncate text-xs font-normal text-text-muted">{LAYOUT_NAMES[row.layout]}</span></>, "font-medium")}{row.columns.length === 1 && add(row.columns[0])}</div>
        {row.columns.length === 1 ? list(row.columns[0]) : <ul className="ml-2 border-l border-border pl-1">{row.columns.map((column, at) => <li key={column.id}><div className="flex items-center">{entry(column.id, `Column ${at + 1}`, "text-text-muted")}{add(column)}</div>{list(column)}</li>)}</ul>}</li>)}</ul>
      {rows.length < LIMITS.rows ? <Button type="button" size="sm" variant="outline" className="mt-2" onClick={(event) => blank.ask(event.currentTarget, section.id, rows.length)}><Plus className="mr-1 h-4 w-4" aria-hidden />Add row</Button> : <Help>{FULL_ROWS}</Help>}
      {full ? <Help>{FULL}</Help> : elementsOf(rows).length > LIMITS.elements - 6 && <Help>{elementsOf(rows).length} of {LIMITS.elements} elements used.</Help>}</div>
  </>;
}

function IconPicker({ value, onChange }: { value: string; onChange: (icon: string) => void }) {
  const [typed, setTyped] = useState(""), id = useId(), found = ICON_NAMES.filter((name) => matchesIcon(name, typed));
  return <div><Label htmlFor={id}>Search icons</Label>
    <Input id={id} type="search" className="mb-2 mt-1 h-9" value={typed} placeholder="Such as “training”" onChange={(event) => setTyped(event.target.value)} />
    <p role="status" className={found.length ? "sr-only" : "text-xs text-text-muted"}>{!typed.trim() ? "" : found.length ? `${found.length} ${found.length === 1 ? "icon" : "icons"} found` : `No icon matches “${typed.trim()}”. Try a simpler word.`}</p>
    <ToggleGroup type="single" aria-label="Icons" value={value} onValueChange={(next) => { if (next) onChange(next); }} className="grid max-h-[204px] grid-cols-6 justify-start gap-1 overflow-y-auto p-0.5">
      {found.map((name) => <ToggleGroupItem key={name} value={name} aria-label={iconLabel(name)} title={iconLabel(name)} className="h-9 min-w-0 border border-transparent bg-transparent px-0 text-text-main hover:bg-muted data-[state=on]:border-primary data-[state=on]:bg-primary/5 data-[state=on]:text-primary"><PageIcon name={name} size={20} /></ToggleGroupItem>)}</ToggleGroup>
    <Help>Icons are decoration. Say what matters in the words beside them.</Help></div>;
}

type Set = (element: BlankElement, group?: string) => void;
function TargetFields({ section, sections, shown, element, set }: Pick<Props, "section" | "sections" | "shown"> & { element: ElementOf<"button">; set: Set }) {
  const id = useId(), { target } = element, at = `${element.id}.target`, change = (next: typeof target, group?: string) => set(put(element, "target", next)!, group);
  const names = sections.map(sectionName), state = (to: DraftSection) => { const drawn = shown.find((row) => row.id === to.id); return !to.enabled ? "hidden" : !drawn ? "nothing to show yet" : hiddenOnPhones(drawn) ? "hidden on phones" : ""; };
  const typed = target?.kind === "url" ? target.href : target?.kind === "email" ? target.address : "", wrong = target?.kind === "url" ? !isWebLink(typed) : !hrefOf(target);
  const line = { at, value: typed, problems: { tried: false, found: typed && wrong ? [{ at, needs: "", fix: `This ${target?.kind === "url" ? "web" : "email"} address isn't finished, so it isn't saved yet.` }] : [] } };
  return <><Choice label="Leads to" value={target?.kind} options={choices.target} onChange={(kind) => { if (kind) change(kind === "url" ? { kind, href: "" } : kind === "email" ? { kind, address: "" } : { kind, section_id: sections.find(({ type }) => type === "signup")!.id }); }} />
    {target?.kind === "section" && <div><Label htmlFor={id}>Section</Label><select id={id} className="mt-1 h-10 w-full rounded-md border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2" value={target.section_id} onChange={(event) => change({ kind: "section", section_id: event.target.value })}>
      {!sections.some((row) => row.id === target.section_id) && <option value={target.section_id}>A section that was deleted</option>}
      {sections.map((row, index) => row.id !== section.id && <option key={row.id} value={row.id}>{names[index]}{names.indexOf(names[index]) !== names.lastIndexOf(names[index]) ? ` (section ${index + 1})` : ""}{state(row) && `, ${state(row)}`}</option>)}</select></div>}
    {target?.kind === "url" && <LineField {...line} label="Web address" inputMode="url" placeholder="https://" maxLength={LIMITS.link} help="Opens in a new tab." onChange={(href, group) => change({ kind: "url", href }, group)} onLeave={() => { if (completed(typed) !== typed) change({ kind: "url", href: completed(typed) }, at); }} />}
    {target?.kind === "email" && <LineField {...line} label="Email address" placeholder="name@example.com" maxLength={254} help="Opens the visitor's email app." onChange={(address, group) => change({ kind: "email", address }, group)} onLeave={() => { if (typed.trim() !== typed) change({ kind: "email", address: typed.trim() }, at); }} />}</>;
}

function ElementFields(props: Props & { element: BlankElement; row: BlankRow; place: Place; set: Set; changed: boolean }) {
  const { element, row, place, set, changed, section, theme, colors, text } = props, at = `${section.id}.${element.id}`;
  const reset = changed && <Button type="button" size="sm" variant="outline" className="h-8" onClick={() => set(resetElement(element))}><RotateCcw className="h-4 w-4" aria-hidden />Reset styles to theme</Button>;
  // A picture or video of an element takes the options one of a section has.
  const image = (wide: boolean) => <ImageFields {...props} problems={noProblems} section={element as unknown as DraftSection} drawn={props.drawn} wide={wide} onChange={(next, group) => set(next as unknown as BlankElement, group)} />;
  const align = <T extends ElementOf<"picture" | "button" | "icon" | "divider">>(from: T) => <Choice label="Alignment" value={from.align} theme="left" options={choices.align} onChange={(value) => set(put(from, "align" as keyof T, value as T[keyof T])!)} />;
  const line = (field: string, label: string, value: string | undefined, maxLength: number, help?: string) => <LineField at={`${at}.${field}`} label={label} value={value} maxLength={maxLength} help={help} problems={noProblems} onChange={(next, group) => set(put(element, field as "id", next.trim() ? next : undefined)!, group)} />;
  switch (element.type) {
    case "heading": return <Fold name="content" title="Content" changed={false}>{text(textKey(section.id, "title", element.id))}<Help>Type here or on the page. Press Alt+F10 in a text for its styles.</Help>
      <Choice label="Heading size" value={element.level} theme="large" options={choices.level} onChange={(level) => set(put(element, "level", level)!)} /><Help>Large for what the section is about, small for its parts.</Help></Fold>;
    case "text": return <Fold name="content" title="Content" changed={false}>{text(textKey(section.id, "text", element.id))}<Help>Type here or on the page. Press Alt+F10 in a text for its styles.</Help></Fold>;
    case "picture": return <Fold name="content" title="Picture" changed={changed}>{image(row.columns.length === 1)}{(element.image_style?.shape === "square" || element.image_style?.shape === "portrait") && align(element)}{reset}</Fold>;
    case "video": { const problem = element.video_url && props.missing(element);
      return <><Fold name="content" title="Content" changed={false}><LineField at={`${at}.video`} label="Video link" value={element.video_url} inputMode="url" placeholder="https://" help="A video on YouTube or Vimeo. Nothing loads from there until a visitor presses play."
          problems={{ tried: false, found: problem ? [{ at: `${at}.video`, needs: "", fix: "This isn't a link to one YouTube or Vimeo video, so it isn't saved yet. Open the video there and copy its address." }] : [] }}
          onChange={(video_url, group) => set({ ...element, video_url }, group)} onLeave={() => { const link = element.video_url ?? ""; if (completed(link) !== link) set({ ...element, video_url: completed(link) }, `${at}.video`); }} />
        {line("title", "Title (optional)", element.title, LIMITS.videoTitle, "Read out to people who can't see the video.")}</Fold>
        <Fold name="image" title="Cover picture" changed={changed}>{image(false)}{reset}</Fold></>; }
    case "button": return <><Fold name="content" title="Content" changed={false}>{line("label", "Wording", element.label, LIMITS.label)}<TargetFields {...props} element={element} set={set} /></Fold>
      <Fold name="style" title="Style" changed={changed}><ButtonStyleFields button={element} which="primary" place={place} theme={theme} colors={colors} set={(key, value, group) => set(put(element as ButtonStyle, key, value) as BlankElement, group)} />{align(element)}{reset}</Fold></>;
    case "icon": { const tile = element.background && [colorHex(element.background, colors)];
      return <><Fold name="content" title="Icon" changed={false}><IconPicker value={element.icon} onChange={(icon) => set({ ...element, icon })} /></Fold>
        <Fold name="style" title="Style" changed={changed}><Choice label="Size" value={element.size} theme="m" options={choices.iconSize} onChange={(value) => set(put(element, "size", value)!)} />
          <ColorField label="Colour" value={element.color} auto={(tile ? placeOn(tile, colors) : place).on.accent} against={tile || place.behind} colors={colors} onChange={(color, group) => set(put(element, "color", color)!, group)} />
          <ColorField label="Background" value={element.background} colors={colors} onChange={(color, group) => set(put(element, "background", color)!, group)} />
          {tile && <Choice label="Corners" value={element.shape} theme={cornersOf(theme.radius)} options={choices.corners} onChange={(value) => set(put(element, "shape", value)!)} />}{align(element)}{reset}</Fold></>; }
    case "divider": return <Fold name="content" title="Style" changed={changed}><Choice label="Thickness" value={element.weight} theme="thin" options={choices.weight} onChange={(value) => set(put(element, "weight", value)!)} />
      <Choice label="Length" value={element.width} theme="full" options={choices.length} onChange={(value) => set(put(element, "width", value)!)} />{element.width === "short" && align(element)}
      <ColorField label="Colour" value={element.color} auto={place.on.line} colors={colors} onChange={(color, group) => set(put(element, "color", color)!, group)} />{reset}</Fold>;
    case "spacer": return <Fold name="content" title="Height" changed={false}><Choice label="Empty space" value={element.size} options={choices.space} onChange={(size) => { if (size) set({ ...element, size }); }} /></Fold>;
  }
}

const WAYS: [Way, LucideIcon][] = [["up", ArrowUp], ["down", ArrowDown], ["left", ArrowLeft], ["right", ArrowRight]];
export default function BlankPanel({ spot, group, onGroup, onPhone, ...props }: Props & { spot: Spot; group: PanelGroup | ""; onGroup: (group: PanelGroup | "") => void; onPhone: boolean }) {
  const { blank, section, drawn, theme, colors, missing, onChange } = props, { row, r, column, c, element } = spot, id = (element ?? column ?? row).id, problem = element && missing(element);
  const several = row.columns.length > 1, names = [sectionName(section), `Row ${r + 1}`, column && (several ? `Column ${c! + 1}` : "Column"), element && ELEMENT_NAMES[element.type]].filter(Boolean) as string[], ids = ["", row.id, column?.id ?? ""], name = names[names.length - 1], thing = element ? name.toLowerCase() : "row";
  const set: Set = (next, undo) => { if (next !== element) blank.set(section.id, next, undo && `${undo}:${id}`); }, setBox = (box: BlankColumn["box"], undo?: string) => blank.change(section.id, (rows) => setColumn(rows, put(column!, "box", box)!), undo && `${undo}:${id}`);
  const change = (next: BlankRow) => blank.change(section.id, (rows) => setRow(rows, next)), noCopy = !column || element ? blank.noCopy(section.id, id) : undefined, canPaste = element && blank.copied?.element.type === element.type;
  const phones = !column && several && <Fold name="phone" title={<><Smartphone className="h-4 w-4" aria-hidden />On phones</>} changed={Boolean(row.phone)}>
    <Choice label="Columns" value={row.phone} theme={"stacked" as NonNullable<BlankRow["phone"]> | "stacked"} options={choices.phoneRow} onChange={(value) => change(put(row, "phone", value as BlankRow["phone"])!)} />
    <Help>{row.phone === "right_first" ? "The last column comes first, then the others in order." : row.phone === "side_by_side" ? "Two columns to a line. Best for pictures, icons and a few words." : "One column below the other, from left to right."}{onPhone ? "" : " Switch the preview to Phone to see it."}</Help></Fold>;
  return <div>
    <nav aria-label="Where this is" className="min-h-7 pr-8"><ol className="flex flex-wrap items-center">{names.slice(0, -1).map((step, index) => <li key={index} className="flex min-w-0 items-center"><button type="button" onClick={() => blank.pick(section.id, ids[index])} className={`min-h-6 max-w-32 truncate rounded-sm border-0 bg-transparent p-0 text-xs font-medium text-primary underline-offset-2 hover:underline ${focusRing}`}>{step}</button><ChevronRight className="mx-0.5 h-3.5 w-3.5 shrink-0 text-text-muted" aria-hidden /></li>)}</ol></nav>
    <h2 data-panel-title tabIndex={-1} className="mb-1 w-fit rounded-sm text-base font-semibold focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">{name}</h2>
    {(element || !column) && <div role="group" aria-label={`Actions for this ${thing}`} className="-ml-2 flex">
      {WAYS.filter(([way]) => way === "up" || way === "down" || (element && several)).map(([way, icon]) => <Tool key={way} icon={icon} label={`Move ${thing} ${way}`} off={!blank.canStep(section.id, id, way)} onClick={() => blank.step(section.id, id, way)} />)}
      <Tool icon={CopyPlus} label={`Duplicate ${thing}`} off={Boolean(noCopy)} onClick={() => (noCopy ? blank.say(noCopy) : blank.duplicate(section.id, id))} /><Tool icon={Trash2} label={`Delete ${thing}`} onClick={(event) => { once(event); blank.remove(section.id, id); }} />
      {element && <DropdownMenu><DropdownMenuTrigger asChild><button type="button" className={iconButton} aria-label={`Style of this ${thing}`} title="Copy, paste or reset its style"><MoreHorizontal className="h-4 w-4" aria-hidden /></button></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuItem onSelect={() => blank.copy(element, colors)}><Copy className="mr-2 h-4 w-4" aria-hidden />Copy style</DropdownMenuItem>
          <DropdownMenuItem disabled={!canPaste} onSelect={() => set(keepColors(pasteElement(element, blank.copied!.element), colors, blank.copied!.colors))}><ClipboardPaste className="mr-2 h-4 w-4" aria-hidden />Paste style</DropdownMenuItem>
          <DropdownMenuItem disabled={!isElementStyled(element)} onSelect={() => set(resetElement(element))}><RotateCcw className="mr-2 h-4 w-4" aria-hidden />Reset styles to theme</DropdownMenuItem></DropdownMenuContent></DropdownMenu>}</div>}
    {noCopy && <Help>{noCopy}</Help>}
    {problem && <p className="mt-2 flex items-start gap-2 rounded-md bg-muted p-2 text-xs text-text-main"><EyeOff className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden /><span>{problem.phones ? "Phones don't show this." : "Visitors don't see this yet."} {problem.why}</span></p>}
    <Accordion type="single" collapsible value={group} onValueChange={(next) => onGroup(next as PanelGroup | "")}><Fragment key={id}>
      {element ? <ElementFields {...props} element={element} row={row} place={columnBox(drawn, column!, theme, colors).place} set={set} changed={isElementStyled(element)} />
        : column ? <Fold name="content" title="Box" changed={Boolean(column.box)}><Help>A background, a border or a shadow turns this column into a box.</Help>
            <CardFields {...props} problems={noProblems} section={{ ...section, cards: column.box }} drawn={{ ...drawn, cards: column.box }} onChange={(next, undo) => setBox(next.cards, undo)} />
            {column.box && <Button type="button" size="sm" variant="outline" className="h-8" onClick={() => setBox(undefined)}><RotateCcw className="h-4 w-4" aria-hidden />Reset styles to theme</Button>}</Fold>
        : <><Fold name="content" title="Layout" changed={Boolean(row.gap || row.align)}><Choice label="Columns" value={row.layout} options={choices.layout} columns={3} onChange={(layout) => { if (layout) blank.setLayout(section.id, row, layout); }} />
            {several && <Choice label="Space between columns" value={row.gap} theme="normal" options={choices.gap} onChange={(gap) => change(put(row, "gap", gap)!)} />}
            {several && <Choice label="Vertical alignment" value={row.align} theme="top" options={choices.sit} onChange={(align) => change(put(row, "align", align)!)} />}</Fold>{phones}</>}
    </Fragment></Accordion>
    {element && <label className="mt-3 flex items-center gap-3 text-sm"><input type="checkbox" className="h-5 w-5 accent-primary" checked={!element.phone_hidden} onChange={(event) => set(put(element, "phone_hidden", event.target.checked ? undefined : true)!)} />Show on phones</label>}
    {column && !element && <Button type="button" size="sm" variant="outline" className="mt-3" onClick={(event) => blank.ask(event.currentTarget, section.id, column.elements.length, column.id)}><Plus className="mr-1 h-4 w-4" aria-hidden />Add an element</Button>}
    <HardToRead {...props} onChange={onChange} />
  </div>;
}
