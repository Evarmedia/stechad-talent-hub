import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, type LucideIcon } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Pie, PieChart, XAxis, YAxis } from "recharts";
import { Badge } from "@stechad/ui/badge";
import { Button } from "@stechad/ui/button";
import { Card } from "@stechad/ui/card";
import { ChartContainer, ChartTooltip } from "@stechad/ui/chart";
import { cn } from "@stechad/ui/lib/utils";
import { useAuthContext } from "../../../../../hooks/useAuthContext";
import { canVisitHRPath } from "../../../../lib/permissions";
import { count, PARTS, percent, type Part } from "../overview";

const tones = { amber: "border-amber-600/40 text-amber-700", green: "border-emerald-600/40 text-emerald-700", quiet: "text-text-muted" };
export const Status = ({ children, tone }: { children: ReactNode; tone: keyof typeof tones }) => <Badge variant="outline" className={cn("whitespace-nowrap font-medium", tones[tone])}>{children}</Badge>;
export const Initials = ({ name, className = "h-9 w-9" }: { name: string; className?: string }) =>
  <span aria-hidden className={cn("inline-flex shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold uppercase text-slate-600", className)}>{name.split(" ").filter(Boolean).slice(0, 2).map((word) => word[0]).join("")}</span>;
export const Quiet = ({ children }: { children: ReactNode }) => <p className="py-3 text-sm text-text-muted">{children}</p>;
export const LoadError = ({ message, onRetry }: { message: string; onRetry: () => void }) =>
  <div role="alert" className="flex flex-wrap items-center justify-between gap-3 text-sm"><p>Could not load this. <span className="text-text-muted">{message}</span></p><Button size="sm" variant="outline" onClick={onRetry}>Try again</Button></div>;

// Custom roles can open the dashboard without every page it points to, so those links are left out.
export function More({ to, children }: { to: string; children: ReactNode }) {
  const { user } = useAuthContext();
  if (!canVisitHRPath(user, to.split("?")[0])) return null;
  return <Link to={to} className="inline-flex shrink-0 items-center gap-1 rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{children}<ArrowRight className="h-4 w-4" aria-hidden /></Link>;
}
// `stacked` puts the icon above the text on phones, for figures that sit two in a row there.
export function Figure({ icon: Icon, label, value, to, stacked, children }: { icon: LucideIcon; label: string; value: ReactNode; to: string; stacked?: boolean; children: ReactNode }) {
  const { user } = useAuthContext(), linked = canVisitHRPath(user, to.split("?")[0]);
  return <Card className={cn("relative flex gap-4 p-5", stacked && "max-sm:flex-col max-sm:gap-3 max-sm:p-4", linked && "transition-colors hover:border-primary/40")}>
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary"><Icon className="h-5 w-5" aria-hidden /></span>
    <div className="min-w-0 flex-1">
      <p className="text-sm text-text-muted">{linked ? <Link to={to} className="after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring">{label}</Link> : label}</p>
      <p className="mt-0.5 text-[1.625rem] font-semibold leading-8 tracking-tight">{value}</p>
      <div className="mt-1.5 text-xs text-text-muted">{children}</div>
    </div>
  </Card>;
}
export const Panel = ({ title, note, link, footer, children }: { title: string; note?: string; link?: ReactNode; footer?: ReactNode; children: ReactNode }) =>
  <Card className="flex min-w-0 flex-col">
    <div className="flex items-start justify-between gap-4 px-5 pb-4 pt-5"><div><h2 className="text-base font-semibold">{title}</h2>{note && <p className="mt-0.5 text-sm text-text-muted">{note}</p>}</div>{link}</div>
    <div className="flex-1 px-5 pb-5">{children}</div>
    {footer && <div className="flex flex-wrap items-center justify-between gap-3 rounded-b-lg border-t bg-muted/50 px-5 py-3.5">{footer}</div>}
  </Card>;
export const Meter = ({ value, total, label, className }: { value: number; total: number; label: string; className?: string }) =>
  <div role="img" aria-label={`${label}: ${value} of ${total}`} className={cn("h-2 overflow-hidden rounded-full bg-primary/10", className)}><div className="h-full rounded-full bg-primary" style={{ width: `${percent(value, total)}%` }} /></div>;

export const Row = ({ title, note, lead, children }: { title: string; note?: ReactNode; lead?: ReactNode; children: ReactNode }) => <li className="flex items-center gap-3 py-3 text-sm">
  {lead}<span className="min-w-0 flex-1"><span className="block font-medium">{title}</span>{note && <span className="text-xs text-text-muted">{note}</span>}</span><span className="shrink-0">{children}</span>
</li>;

// One count over time. `tick` stands under the bar; `name` is the whole of it, for the tooltip and for people who hear the page.
export type Column = { tick: string; name: string; value: number };
export function Columns({ rows, one, many, empty }: { rows: Column[]; one: string; many?: string; empty: string }) {
  if (!rows.some((row) => row.value)) return <Quiet>{empty}</Quiet>;
  return <>
    <ChartContainer config={{}} className="aspect-auto h-44 w-full" aria-hidden><BarChart data={rows} accessibilityLayer={false} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
      <CartesianGrid vertical={false} />
      <XAxis dataKey="tick" tickLine={false} axisLine={false} tickMargin={8} minTickGap={12} />
      <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} tickCount={4} />
      <ChartTooltip wrapperStyle={{ zIndex: 10 }} content={({ payload }) => { const row = payload?.[0]?.payload as Column | undefined; return row ? <div className="rounded-md border bg-white px-2.5 py-1.5 text-xs shadow-md"><strong className="tabular-nums">{count(row.value, one, many)}</strong><span className="block text-text-muted">{row.name}</span></div> : null; }} />
      <Bar dataKey="value" fill={PARTS[0]} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
    </BarChart></ChartContainer>
    <ul className="sr-only">{rows.map((row) => <li key={row.name}>{row.name}: {count(row.value, one, many)}</li>)}</ul>
  </>;
}

// One whole in parts, with every part named and counted beside the ring.
export function Breakdown({ parts, value, caption, format = String }: { parts: Part[]; value: string; caption: string; format?: (value: number) => string }) {
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  return <div className="flex flex-col items-center gap-6 sm:flex-row">
    <div className="relative h-44 w-44 shrink-0" aria-hidden>
      <ChartContainer config={{}} className="aspect-square h-44"><PieChart accessibilityLayer={false}>
        <ChartTooltip wrapperStyle={{ zIndex: 10 }} content={({ payload }) => payload?.[0] ? <div className="rounded-md border bg-white px-2.5 py-1.5 text-xs shadow-md"><strong className="tabular-nums">{format(Number(payload[0].value))}</strong> {payload[0].name} ({percent(Number(payload[0].value), total)}%)</div> : null} />
        <Pie data={parts} dataKey="value" nameKey="name" innerRadius="72%" outerRadius="100%" strokeWidth={2} stroke="#fff" startAngle={90} endAngle={-270} isAnimationActive={false} />
      </PieChart></ChartContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center"><span className="text-lg font-semibold">{value}</span><span className="max-w-24 text-xs text-text-muted">{caption}</span></div>
    </div>
    <dl className="w-full space-y-2.5 text-sm">{parts.map((part) => <div key={part.name} className="flex items-center gap-2.5">
      <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: part.fill }} /><dt className="text-text-muted">{part.name}</dt><dd className="ml-auto font-medium tabular-nums">{format(part.value)}</dd>
    </div>)}</dl>
  </div>;
}
