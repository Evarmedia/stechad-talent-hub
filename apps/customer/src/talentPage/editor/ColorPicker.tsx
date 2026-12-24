import { useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Plus, TriangleAlert } from "lucide-react";
import { Button } from "@stechad/ui/button";
import { Input } from "@stechad/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@stechad/ui/popover";
import { isHex, type Color, type ThemeColor } from "../richDoc";
import { READS, colorHex, contrastOn, readableOn, type Colors } from "../themes";
import { hold } from "./history";
import { COLOR_NAMES, LIMITS, brandRef } from "./model";
import { PaletteContext } from "./palette";

// Says a colour is hard to read, with one click to correct it. It never stops anyone from publishing.
export function ContrastNote({ children, onFix }: { children: ReactNode; onFix?: () => void }) {
  return <div role="status" className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900">
    <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /><div className="space-y-1.5">{children}
      {onFix && <Button type="button" size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={onFix}>Fix contrast</Button>}</div></div>;
}

// A colour typed as a hex or picked with the browser's own picker. Half-typed values wait until they are whole.
// Everything picked in one opening of the browser's picker is one undo step.
export function HexField({ id, value, label, onChange }: { id?: string; value: string; label: string; onChange: (hex: `#${string}`, group?: string) => void }) {
  const [typed, setTyped] = useState(value);
  const opening = useRef("");
  useEffect(() => setTyped(value), [value]);
  return <div className="flex items-center gap-2">
    <input type="color" aria-label={`Pick ${label}`} className="h-9 w-12 shrink-0 cursor-pointer rounded border border-border bg-white p-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" value={isHex(value) ? value : "#000000"} onClick={() => { opening.current = hold(); }} onChange={(event) => onChange(event.target.value as `#${string}`, opening.current)} />
    <Input id={id} aria-label={id ? undefined : `${label} as hex`} className="h-9 font-mono" maxLength={7} spellCheck={false} value={typed} placeholder="#2563eb" onBlur={() => setTyped(value)}
      onChange={(event) => { const next = event.target.value.trim().toLowerCase(); setTyped(next); if (isHex(next)) onChange(next); }} />
  </div>;
}

const SWATCHES = "grid grid-cols-7 gap-1";
// The one colour picker: theme and brand colours by reference, then a custom one. `against` holds what it must read on.
export default function ColorPicker({ label, value, start, onChange, colors, against, trigger, offset, clear = "Remove colour", onClosed }: {
  label: string; value?: Color; colors: Colors; against?: string[]; trigger: ReactNode; offset?: number; onClosed?: () => void;
  // `start` is what a custom colour begins from; `clear` names the way back to no colour, null where one is needed.
  start?: string; clear?: string | null; onChange: (color: Color | undefined, group?: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const heading = useId(), brand = useId();
  const { palette, add } = useContext(PaletteContext), [added, setAdded] = useState<Color>();
  const hex = value && colorHex(value, colors), ratio = hex && against ? contrastOn(hex, against) : READS, better = hex && against ? readableOn(hex, against) : "";
  const choose = (color: Color | undefined) => { onChange(color); onClosed?.(); setOpen(false); };
  const swatch = (color: Color, name: string, spoken: string) => <button key={color} type="button" title={`${name}, ${colorHex(color, colors)}`} aria-label={spoken} aria-pressed={value === color} autoFocus={color === added} onClick={() => choose(color)}
    className={`h-7 w-7 rounded-full border border-black/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${value === color ? "ring-2 ring-primary ring-offset-2" : ""}`} style={{ background: colorHex(color, colors) }} />;
  const addable = add && value && isHex(value) && palette.length < LIMITS.palette && !palette.some(({ color }) => color === value.toLowerCase());
  return <Popover open={open} onOpenChange={(next) => { setAdded(undefined); setOpen(next); }}>
    <PopoverTrigger asChild>{trigger}</PopoverTrigger>
    <PopoverContent data-text-tools sideOffset={offset} align={onClosed ? "center" : "end"} aria-labelledby={heading} className="w-64 space-y-3 p-3" onCloseAutoFocus={onClosed ? (event) => { event.preventDefault(); onClosed(); } : undefined}>
      <h2 id={heading} className="text-sm font-semibold">{label}</h2>
      <div role="group" aria-label="Theme colours" className={SWATCHES}>{(Object.keys(COLOR_NAMES) as ThemeColor[]).map((key) => swatch(key, COLOR_NAMES[key], COLOR_NAMES[key]))}</div>
      {palette.length > 0 && <div className="space-y-1.5"><p id={brand} className="text-xs font-medium text-text-muted">Brand colours</p><div role="group" aria-labelledby={brand} className={SWATCHES}>{palette.map((entry) => swatch(brandRef(entry), entry.name, `${entry.name}, ${entry.color}`))}</div></div>}
      <div className="space-y-1"><p className="text-xs font-medium text-text-muted">Custom</p><HexField label="a custom colour" value={hex || start || ""} onChange={onChange} />
        {addable && <Button type="button" size="sm" variant="ghost" className="h-8 w-full justify-start px-2" onClick={() => { const group = hold(), color = add(value.toLowerCase(), group); setAdded(color); onChange(color, group); }}><Plus className="h-4 w-4" aria-hidden />Add to brand colours</Button>}
        {added && value === added && <p role="status" className="text-xs text-text-muted">Added to your brand colours. Rename it in Design.</p>}</div>
      {ratio < READS && <ContrastNote onFix={contrastOn(better, against!) > ratio ? () => onChange(better as Color) : undefined}><p>Hard to read here: contrast is {ratio.toFixed(1)}, and 4.5 is the least that reads well.</p></ContrastNote>}
      {value && clear && <Button type="button" size="sm" variant="ghost" className="h-8 w-full justify-start px-2" onClick={() => choose(undefined)}>{clear}</Button>}
    </PopoverContent>
  </Popover>;
}
