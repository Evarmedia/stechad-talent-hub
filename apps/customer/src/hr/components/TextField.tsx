import type { ComponentProps } from "react";
import { Input } from "@stechad/ui/input";
import { Label } from "@stechad/ui/label";

type Props = ComponentProps<typeof Input> & { id: string; label: string; hint?: string; error?: string; prefix?: string; suffix?: string };
// A labelled input whose note underneath is either its hint or what is wrong with it.
export default function TextField({ id, label, hint, error, prefix, suffix, className = "", "aria-describedby": described, ...input }: Props) {
  const note = error || hint;
  return <div className="min-w-0 space-y-1.5">
    <Label htmlFor={id}>{label}</Label>
    <div className="relative">
      {prefix && <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">{prefix}</span>}
      <Input id={id} aria-invalid={error ? true : undefined} aria-describedby={[note && `${id}-note`, described].filter(Boolean).join(" ") || undefined} className={`${prefix ? "pl-8" : ""} ${suffix ? "pr-8" : ""} ${error ? "border-destructive" : ""} ${className}`} {...input} />
      {suffix && <span aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">{suffix}</span>}
    </div>
    {note && <p id={`${id}-note`} className={error ? "text-sm text-destructive" : "text-xs text-muted-foreground"}>{note}</p>}
  </div>;
}
