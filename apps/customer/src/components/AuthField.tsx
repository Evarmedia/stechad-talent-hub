import type { ComponentProps, ReactNode } from "react";
import { Input } from "@stechad/ui/input";
import { Label } from "@stechad/ui/label";
import PasswordInput from "@stechad/ui/PasswordInput";

type Props = ComponentProps<typeof Input> & { id: string; label: string; hint?: string; error?: string; aside?: ReactNode; revealLabel?: string };
// A labelled field on the sign-in and sign-up pages. The note under it is its hint, or what is wrong with it.
export default function AuthField({ id, label, hint, error, aside, type, revealLabel, ...input }: Props) {
  const note = error || hint;
  const props = { id, name: id, "aria-invalid": error ? true : undefined, "aria-describedby": note ? `${id}-note` : undefined, className: `h-11 ${error ? "border-destructive" : "border-gray-300"}`, ...input };
  return <div className="min-w-0 space-y-1.5">
    <div className="flex items-baseline justify-between gap-3"><Label htmlFor={id}>{label}</Label>{aside}</div>
    {type === "password" ? <PasswordInput revealLabel={revealLabel} {...props} /> : <Input type={type} {...props} />}
    {note && <p id={`${id}-note`} className={error ? "text-sm text-destructive" : "text-xs text-text-muted"}>{note}</p>}
  </div>;
}
