import { useContext, useId, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { AccordionContent, AccordionItem, AccordionTrigger } from "@stechad/ui/accordion";
import { Button } from "@stechad/ui/button";
import { Input } from "@stechad/ui/input";
import { Label } from "@stechad/ui/label";
import { Slider } from "@stechad/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "@stechad/ui/toggle-group";
import type { Color } from "../richDoc";
import type { Focal } from "../sectionStyles";
import { colorHex, type Colors } from "../themes";
import ColorPicker from "./ColorPicker";
import { hold } from "./history";
import { colorName, imageUrl, isThemeColor, type MediaFile, type Problem } from "./model";
import type { Option } from "./optionPictures";
import { PaletteContext } from "./palette";

// The controls of the options panel. All of them report `undefined` for the theme's own look, which removes the
// option, and a group name for changes that belong to one drag.
export const Help = ({ children }: { children: ReactNode }) => <p className="mt-1 text-xs text-text-muted">{children}</p>;
// One group of options inside an accordion, marked when something in it was changed.
export const Fold = ({ name, title, changed, children }: { name: string; title: ReactNode; changed: boolean; children: ReactNode }) => <AccordionItem value={name} data-group={name} className="-mx-1">
  <AccordionTrigger className="rounded-sm border-0 bg-transparent px-1 py-3 text-left text-sm font-semibold text-text-main hover:no-underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
    <span className="flex items-center gap-2">{title}{changed && <><span aria-hidden title="Changed from the theme" className="h-1.5 w-1.5 rounded-full bg-primary" /><span className="sr-only">, changed from the theme</span></>}</span></AccordionTrigger>
  <AccordionContent className="space-y-4 px-1">{children}</AccordionContent></AccordionItem>;
export type ChooseImage = (apply: (fileId: string | null) => void) => void;

// What keeps the page from being saved, beside the field it is in. What is only still empty turns red once someone tried to save.
export type Problems = { found: Problem[]; tried: boolean };
export function ProblemNote({ id, at, problems: { found, tried } }: { id?: string; at: string; problems: Problems }) {
  const problem = found.find((row) => row.at === at);
  return problem ? <p id={id} className={`mt-1 text-xs ${problem.blank && !tried ? "text-text-muted" : "text-destructive"}`}>{problem.fix}</p> : null;
}
// One line of plain text. While someone types in it, nothing half-typed is called wrong.
export function LineField({ at, label, value = "", problems, help, onLeave, onChange, ...input }: {
  at: string; label: string; value?: string; problems: Problems; help?: string; maxLength?: number; placeholder?: string; inputMode?: "url"; onLeave?: () => void; onChange: (value: string, group: string) => void;
}) {
  const id = useId(), [typing, setTyping] = useState(false), problem = !typing && problems.found.find((row) => row.at === at);
  return <div data-field={at}><Label htmlFor={id}>{label}</Label>
    <Input {...input} id={id} data-draft-text className="mt-1" value={value} aria-invalid={Boolean(problem && (problems.tried || !problem.blank))} aria-describedby={problem || help ? `${id}-note` : undefined}
      onFocus={() => setTyping(true)} onBlur={() => { setTyping(false); onLeave?.(); }} onChange={(event) => onChange(event.target.value.replace(/\p{Cc}/gu, " "), at)} />
    {problem ? <ProblemNote id={`${id}-note`} at={at} problems={problems} /> : help && <p id={`${id}-note`} className="mt-1 text-xs text-text-muted">{help}</p>}</div>;
}

export function ImageField({ label, fileId, media, choose, onChange, whole, required }: { label: string; fileId?: string | null; media: MediaFile[]; choose: ChooseImage; onChange: (id: string | null) => void;
  // `whole` shows it uncropped; a `required` picture, named by what it belongs to, can only be changed.
  whole?: boolean; required?: string;
}) {
  const url = imageUrl(media, fileId), missing = Boolean(fileId && !url);
  return <div><Label>{label}</Label>
    <div className={`mt-1 flex items-center gap-3 rounded-md border p-2 ${missing ? "border-destructive" : "border-border"}`}>
      {url ? <img src={url} alt="" className={`h-12 w-16 rounded ${whole ? "bg-muted object-contain" : "object-cover"}`} /> : <span className={`flex h-12 w-16 items-center justify-center rounded bg-muted text-xs ${missing ? "text-destructive" : "text-text-muted"}`}>{missing ? "Missing" : "None"}</span>}
      <Button type="button" size="sm" variant="outline" onClick={() => choose(onChange)}>{fileId ? "Change" : "Choose"}</Button>
      {fileId && !required && <Button type="button" size="sm" variant="ghost" onClick={() => onChange(null)}>Remove</Button>}
    </div>
    {missing && <p role="alert" className="mt-1 text-xs text-destructive">This picture isn't in your library any more. Choose another or remove {required ? `the ${required}` : "it"} before you save.</p>}</div>;
}

// A few options side by side, each with a small picture. `theme` is the option the theme uses: it shows as picked
// while nothing is chosen, and picking it removes the choice.
export function Choice<T extends string | number>({ label, value, theme, options, columns = options.length, onChange }: { label: string; value?: T; theme?: T; options: Option<T>[]; columns?: number; onChange: (value: T | undefined) => void }) {
  const id = useId(), shown = value ?? theme;
  return <div><p id={id} className="mb-1.5 text-sm">{label}</p>
    <ToggleGroup type="single" aria-labelledby={id} value={shown === undefined ? "" : String(shown)} className="grid w-full items-stretch gap-1" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      onValueChange={(next) => { const picked = options.find((option) => String(option.value) === next)?.value; onChange(picked === theme ? undefined : picked); }}>
      {options.map((option) => <ToggleGroupItem key={option.value} value={String(option.value)} className="h-auto min-w-0 flex-col gap-1 border border-border bg-background px-0.5 py-1.5 text-[11px] font-normal leading-none text-text-muted hover:bg-muted hover:text-text-main data-[state=on]:border-primary data-[state=on]:bg-primary/5 data-[state=on]:font-medium data-[state=on]:text-primary">
        {option.picture}<span className="max-w-full truncate leading-tight">{option.label}</span></ToggleGroupItem>)}
    </ToggleGroup></div>;
}

// One colour: its name, what it is now, and the shared picker. `auto` is the colour drawn while nobody chose one.
export function ColorField({ label, value, auto, against, colors, onChange, required, pinned }: {
  label: string; value?: Color; auto?: string; against?: string[]; colors: Colors; onChange: (color: Color | undefined, group?: string) => void;
  // `required` colours have no theme default; a `pinned` one is stored even when it equals the colour drawn now.
  required?: boolean; pinned?: boolean;
}) {
  const { palette } = useContext(PaletteContext), hex = value ? colorHex(value, colors) : auto, name = value ? colorName(value, palette) : "Theme";
  return <div className="flex items-center justify-between gap-3"><span className="text-sm">{label}</span>
    <ColorPicker label={label} value={value} start={auto} colors={colors} against={against} clear={required ? null : "Use the theme's colour"}
      onChange={(color, group) => onChange(!required && !pinned && color && isThemeColor(color) && colors[color] === auto ? undefined : color, group)}
      trigger={<button type="button" aria-label={`${label}: ${name}`} className="inline-flex h-9 w-36 items-center gap-2 rounded-md border border-input bg-background px-2 text-left text-sm hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
        <span aria-hidden className="h-5 w-5 shrink-0 rounded-full border border-black/20" style={{ background: hex ?? "linear-gradient(135deg, #fff 46%, #E53E3E 46% 54%, #fff 54%)" }} /><span className={`truncate ${value ? "" : "text-text-muted"}`}>{name}</span></button>} /></div>;
}

export function RangeField({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (value: number, group: string) => void }) {
  const drag = useRef("");
  return <div><p className="mb-2 flex justify-between text-sm"><span>{label}</span><span aria-hidden className="tabular-nums text-text-muted">{value}%</span></p>
    <Slider aria-label={label} aria-valuetext={`${value}%`} value={[value]} min={0} max={max} step={5} onPointerDown={() => { drag.current = hold(); }} onValueChange={([next]) => onChange(next, drag.current || label)} onValueCommit={() => { drag.current = ""; }} /></div>;
}

// Which part of a picture stays in view when it is cropped: drag on it, or use the arrow keys.
export function FocalField({ url, value, onChange }: { url: string; value?: Focal; onChange: (focal: Focal | undefined, group?: string) => void }) {
  const box = useRef<HTMLDivElement>(null), point = useRef<HTMLButtonElement>(null), drag = useRef("");
  const { x, y } = value ?? { x: 50, y: 50 };
  const set = (left: number, top: number, group: string) => {
    const [nextX, nextY] = [left, top].map((part) => Math.round(Math.min(100, Math.max(0, part))));
    if (nextX !== x || nextY !== y) onChange(nextX === 50 && nextY === 50 ? undefined : { x: nextX, y: nextY }, group);
  };
  const follow = (event: PointerEvent) => { const area = box.current!.getBoundingClientRect(); set((event.clientX - area.left) / area.width * 100, (event.clientY - area.top) / area.height * 100, drag.current); };
  const onKeyDown = (event: KeyboardEvent) => {
    const by = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[event.key];
    if (by) { event.preventDefault(); set(x + by[0], y + by[1], "crop"); }
  };
  return <div><p className="mb-1.5 text-sm">Crop position</p>
    <div ref={box} className="relative mx-auto w-fit cursor-crosshair touch-none select-none" onPointerMove={(event) => { if (drag.current) follow(event); }} onPointerUp={() => { drag.current = ""; }} onPointerCancel={() => { drag.current = ""; }}
      onPointerDown={(event) => { event.preventDefault(); drag.current = hold(); event.currentTarget.setPointerCapture?.(event.pointerId); point.current?.focus({ preventScroll: true }); follow(event); }}>
      <img src={url} alt="" draggable={false} className="block max-h-44 max-w-full rounded-md" />
      <button ref={point} type="button" role="slider" aria-label="Crop position" aria-valuemin={0} aria-valuemax={100} aria-valuenow={x} aria-valuetext={`${x}% across, ${y}% down`} onKeyDown={onKeyDown} style={{ left: `${x}%`, top: `${y}%` }}
        className="absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full border-[3px] border-white bg-primary/70 p-0 shadow-[0_0_0_1.5px_rgb(0_0_0/0.55)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" /></div>
    <Help>Drag the point, or use the arrow keys, to choose what stays in view.</Help></div>;
}
