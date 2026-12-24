import { useEffect, useId, useState, type ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import { Button } from "@stechad/ui/button";
import { Input } from "@stechad/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@stechad/ui/popover";
import type { Color, ThemeColor } from "../richDoc";
import { colorHex, contrast, isHex, readableAccent } from "../themes";

const THEME_NAMES: Record<ThemeColor, string> = { accent: "Accent", on_accent: "On accent", ink: "Text", muted: "Quiet text", bg: "Background", surface: "Surface", line: "Lines" };

// A colour typed as a hex or picked with the browser's own picker. Half-typed values wait until they are whole.
export function HexField({ id, value, label, onChange }: { id?: string; value: string; label: string; onChange: (hex: `#${string}`) => void }) {
  const [typed, setTyped] = useState(value);
  useEffect(() => setTyped(value), [value]);
  return <div className="flex items-center gap-2">
    <input type="color" aria-label={`Pick ${label}`} className="h-9 w-12 shrink-0 cursor-pointer rounded border border-border bg-white p-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" value={isHex(value) ? value : "#000000"} onChange={(event) => onChange(event.target.value as `#${string}`)} />
    <Input id={id} aria-label={id ? undefined : `${label} as hex`} className="h-9 font-mono" maxLength={7} spellCheck={false} value={typed} placeholder="#2563eb" onBlur={() => setTyped(value)}
      onChange={(event) => { const next = event.target.value.trim().toLowerCase(); setTyped(next); if (isHex(next)) onChange(next); }} />
  </div>;
}

// The one colour picker: theme colours by reference, then a custom one. `against` is the colour it must read on.
export default function ColorPicker({ label, value, onChange, colors, against, trigger, offset, onClosed }: {
  label: string; value?: Color; onChange: (color: Color | undefined, live?: boolean) => void; colors: Record<ThemeColor, string>; against?: string; trigger: ReactNode; offset?: number; onClosed?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const heading = useId();
  const hex = value && colorHex(value, colors);
  const ratio = hex && against ? contrast(hex, against) : null;
  const choose = (color: Color | undefined) => { onChange(color); onClosed?.(); setOpen(false); };
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>{trigger}</PopoverTrigger>
    <PopoverContent data-text-tools sideOffset={offset} aria-labelledby={heading} className="w-64 space-y-3 p-3" onCloseAutoFocus={onClosed ? (event) => { event.preventDefault(); onClosed(); } : undefined}>
      <h2 id={heading} className="text-sm font-semibold">{label}</h2>
      <div role="group" aria-label="Theme colours" className="grid grid-cols-7 gap-1">{(Object.keys(THEME_NAMES) as ThemeColor[]).map((key) => <button key={key} type="button" title={THEME_NAMES[key]} aria-label={THEME_NAMES[key]} aria-pressed={value === key} onClick={() => choose(key)}
        className={`h-7 w-7 rounded-full border border-black/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${value === key ? "ring-2 ring-primary ring-offset-2" : ""}`} style={{ background: colors[key] }} />)}</div>
      <div className="space-y-1"><p className="text-xs font-medium text-text-muted">Custom</p><HexField label="a custom colour" value={hex || ""} onChange={(next) => onChange(next, true)} /></div>
      {ratio !== null && ratio < 4.5 && <div role="status" className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900">
        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /><div className="space-y-1.5"><p>Hard to read here: contrast is {ratio.toFixed(1)}, and 4.5 is the least that reads well.</p>
          <Button type="button" size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => onChange(readableAccent(hex, against!).value as Color)}>Fix contrast</Button></div></div>}
      {value && <Button type="button" size="sm" variant="ghost" className="h-8 w-full justify-start px-2" onClick={() => choose(undefined)}>Remove colour</Button>}
    </PopoverContent>
  </Popover>;
}
