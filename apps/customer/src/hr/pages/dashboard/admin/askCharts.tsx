// The chart, table and actions of a data answer, shared by the Data answers page, the Stechad Assistant and the dashboard's pins.
import { useId, useState } from "react";
import { Check, Download, Pin } from "lucide-react";
import { Button } from "@stechad/ui/button";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { download } from "./askDownload";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, XAxis, YAxis } from "recharts";
import { cn } from "@stechad/ui/lib/utils";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@stechad/ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@stechad/ui/table";
import { chartData, colour, formatValue, type Figures, type Supported } from "./askData";

export const HIDDEN_ON_SCREEN = "To protect privacy, values from fewer than 3 people are hidden.";

export function AnswerChart({ answer }: { answer: Figures }) {
  const { result } = answer;
  const data = chartData(result);
  const series = result.columns.slice(1);
  const tick = (value: number) => formatValue(value, result.unit);
  if (answer.chart === "pie") {
    const config: ChartConfig = Object.fromEntries(data.map((row, index) => [row.label, { label: row.label, color: colour(index) }]));
    return <ChartContainer config={config} className="mx-auto aspect-square max-h-72 w-full" aria-label={`Pie chart: ${answer.title}`}>
      <PieChart>
        <ChartTooltip content={<ChartTooltipContent nameKey="label" hideLabel />} />
        <Pie data={data} dataKey="s0" isAnimationActive={false} nameKey="label" innerRadius="45%" strokeWidth={2}>
          {data.map((row, index) => <Cell key={String(row.label)} fill={colour(index)} />)}
        </Pie>
        <ChartLegend content={<ChartLegendContent nameKey="label" />} className="flex-wrap" />
      </PieChart>
    </ChartContainer>;
  }
  const config: ChartConfig = Object.fromEntries(series.map((name, index) => [`s${index}`, { label: name, color: colour(index) }]));
  const legend = series.length > 1 && <ChartLegend content={<ChartLegendContent />} />;
  if (answer.chart === "line") return <ChartContainer config={config} className="aspect-auto h-64 w-full" aria-label={`Line chart: ${answer.title}`}>
    <LineChart data={data} margin={{ left: 4, right: 12, top: 8 }}>
      <CartesianGrid vertical={false} />
      <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={16} />
      <YAxis tickLine={false} axisLine={false} width={56} tickFormatter={tick} />
      <ChartTooltip content={<ChartTooltipContent />} />
      {series.map((_, index) => <Line key={index} dataKey={`s${index}`} type="monotone" stroke={colour(index)} strokeWidth={2} dot={data.length <= 24} isAnimationActive={false} />)}
      {legend}
    </LineChart>
  </ChartContainer>;
  // Months and quarters read left to right; named groups (departments, statuses) as horizontal bars so long names fit.
  const overTime = answer.plan.group_by === "month" || answer.plan.group_by === "quarter";
  return <ChartContainer config={config} className="aspect-auto w-full" style={{ height: overTime ? 256 : Math.max(160, data.length * (series.length > 1 ? 40 : 28) + 48) }} aria-label={`Bar chart: ${answer.title}`}>
    <BarChart data={data} layout={overTime ? "horizontal" : "vertical"} margin={{ left: 4, right: 12, top: 8 }}>
      <CartesianGrid vertical={!overTime} horizontal={overTime} />
      {overTime ? <>
        <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={16} />
        <YAxis tickLine={false} axisLine={false} width={56} tickFormatter={tick} />
      </> : <>
        <XAxis type="number" tickLine={false} axisLine={false} tickFormatter={tick} />
        <YAxis type="category" dataKey="label" tickLine={false} axisLine={false} width={120} />
      </>}
      <ChartTooltip content={<ChartTooltipContent />} />
      {series.map((_, index) => <Bar key={index} dataKey={`s${index}`} fill={colour(index)} radius={3} maxBarSize={36} isAnimationActive={false} />)}
      {legend}
    </BarChart>
  </ChartContainer>;
}

// `limit` shows only the first rows (pin cards); the note about the top 50 then doesn't apply.
export function AnswerTable({ answer, limit }: { answer: Figures; limit?: number }) {
  const { columns, unit, truncated, hidden } = answer.result;
  const rows = limit ? answer.result.rows.slice(0, limit) : answer.result.rows;
  if (!rows.length) return null;
  return <div className="space-y-1">
    <div className="overflow-x-auto rounded-md border">
      <Table>
        <TableHeader><TableRow>{columns.map((column, index) => <TableHead key={index} className={index ? "text-right" : undefined}>{column || answer.title}</TableHead>)}</TableRow></TableHeader>
        <TableBody>{rows.map((row, rowIndex) => <TableRow key={rowIndex}>
          {row.map((cell, index) => <TableCell key={index} className={index ? cn("text-right tabular-nums", cell === null && "text-muted-foreground") : undefined}>{index ? formatValue(cell, unit) : cell}</TableCell>)}
        </TableRow>)}</TableBody>
      </Table>
    </div>
    {truncated && !limit && <p className="text-xs text-muted-foreground">Showing the top 50.</p>}
    {hidden && <p className="text-xs text-muted-foreground">{HIDDEN_ON_SCREEN}</p>}
  </div>;
}

export type PinProps = { pinned: boolean; pinsFull: boolean; pinLimit: number; onPin: () => Promise<void> };
// Downloads of the table, and pinning to the admin dashboard (pins re-run there with no AI).
export function AnswerActions({ answer, pinned, pinsFull, pinLimit, onPin, canPin = true }: { answer: Supported; canPin?: boolean } & PinProps) {
  const [working, setWorking] = useState(false), [error, setError] = useState(""), limitId = useId();
  const run = async (action: () => Promise<void>) => {
    setWorking(true); setError("");
    try { await action(); } catch (cause) { setError(getErrorMessage(cause)); } finally { setWorking(false); }
  };
  return <div className="space-y-2">
    <div className="flex flex-wrap gap-2">
      {answer.result.rows.length > 0 && <>
        <Button type="button" variant="outline" size="sm" disabled={working} onClick={() => void run(() => download(answer, "csv"))}><Download className="mr-2 h-4 w-4" aria-hidden />Download CSV</Button>
        <Button type="button" variant="outline" size="sm" disabled={working} onClick={() => void run(() => download(answer, "xlsx"))}><Download className="mr-2 h-4 w-4" aria-hidden />Download Excel</Button>
      </>}
      {!canPin ? null : pinned ? <Button type="button" variant="secondary" size="sm" disabled><Check className="mr-2 h-4 w-4" aria-hidden />Pinned</Button>
        : <Button type="button" variant="outline" size="sm" disabled={working || pinsFull} aria-describedby={pinsFull ? limitId : undefined} onClick={() => void run(onPin)}><Pin className="mr-2 h-4 w-4" aria-hidden />Pin to dashboard</Button>}
    </div>
    {canPin && !pinned && pinsFull && <p id={limitId} className="text-xs text-muted-foreground">You can pin up to {pinLimit}. Remove one from your dashboard first.</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </div>;
}
