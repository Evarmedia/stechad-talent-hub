import { useRef, useState, type FormEvent } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, XAxis, YAxis } from "recharts";
import { Button } from "@stechad/ui/button";
import { cn } from "@stechad/ui/lib/utils";
import { Card, CardContent } from "@stechad/ui/card";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@stechad/ui/chart";
import { Label } from "@stechad/ui/label";
import { Skeleton } from "@stechad/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@stechad/ui/table";
import { Textarea } from "@stechad/ui/textarea";
import api from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { useRemoteData } from "../../../../hooks/useRemoteData";
import { MAX_QUESTIONS, chartData, colour, contextFor, formatValue, type AskAnswer, type AskOverview, type ThreadEntry } from "./askData";

type Supported = Extract<AskAnswer, { supported: true }>;

// "Ask your data": a question about the organization's HR data becomes a chart and a table. Only totals
// are worked out, never figures about one person. A thread holds up to 10 questions; follow-ups send
// the earlier plans, not the numbers.
export default function AskData() {
  const overview = useRemoteData<AskOverview>("analytics/ask");
  const [question, setQuestion] = useState("");
  const [thread, setThread] = useState<ThreadEntry[]>([]);
  const nextId = useRef(0);
  const busy = thread.some(entry => !entry.answer && !entry.error);
  const left = MAX_QUESTIONS - thread.length;

  const ask = async (text: string, earlier = thread) => {
    const trimmed = text.trim();
    if (trimmed.length < 3 || busy || earlier.length >= MAX_QUESTIONS) return;
    const id = ++nextId.current;
    setThread([...earlier, { id, question: trimmed }]); setQuestion("");
    const settle = (patch: Partial<ThreadEntry>) => setThread(current => current.map(entry => entry.id === id ? { ...entry, ...patch } : entry));
    try {
      const response = await api.post("analytics/ask", { question: trimmed, context: contextFor(earlier) });
      settle({ answer: response.data as AskAnswer });
    } catch (cause) { settle({ error: getErrorMessage(cause) }); }
  };
  const submit = (event: FormEvent) => { event.preventDefault(); void ask(question); };
  const retry = (entry: ThreadEntry) => void ask(entry.question, thread.filter(other => other.id !== entry.id));

  return <div className="space-y-6 p-4 md:p-8">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-primary">Ask your data</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Ask about leave, attendance, expenses, hiring and more. Answers come back as a short summary, a chart and a table, built from totals only, never from one person's records.</p>
      </div>
      {thread.length > 0 && <Button type="button" variant="outline" disabled={busy} onClick={() => setThread([])}>Start a new thread</Button>}
    </div>

    {overview.loading ? <Skeleton className="h-40 w-full" /> : overview.error ? <Card><CardContent className="pt-6">
      <p role="alert" className="text-sm">{overview.error}</p>
      <Button type="button" variant="ghost" className="mt-3" onClick={overview.reload}>Try again</Button>
    </CardContent></Card> : <>
      {thread.map(entry => <AnswerCard key={entry.id} entry={entry} disabled={busy || left <= 0} onAsk={text => void ask(text)} onRetry={() => retry(entry)} />)}

      <Card>
        <CardContent className="space-y-4 pt-6">
          <form onSubmit={submit} className="space-y-2">
            <Label htmlFor="ask-question">{thread.length ? "Ask a follow-up" : "Your question"}</Label>
            <Textarea id="ask-question" rows={2} maxLength={500} value={question} disabled={busy || left <= 0}
              placeholder="For example: How many leave days did each department take this year?"
              onChange={event => setQuestion(event.target.value)}
              onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void ask(question); } }} />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground" aria-live="polite">{left > 0 ? `${left} of ${MAX_QUESTIONS} questions left in this thread. Each question uses one AI request.` : "This thread is full. Start a new thread to ask more."}</p>
              <Button type="submit" disabled={busy || left <= 0 || question.trim().length < 3}>Ask question</Button>
            </div>
          </form>
          {thread.length === 0 && overview.data && <>
            <Suggestions label="Try one of these" items={overview.data.suggestions} disabled={busy} onAsk={text => void ask(text)} />
            <p className="text-xs text-muted-foreground">
              Covers {overview.data.areas.join(", ")}.
              {overview.data.not_in_plan.length > 0 && ` Not in your plan: ${overview.data.not_in_plan.join(", ")}.`}
            </p>
          </>}
        </CardContent>
      </Card>
    </>}
  </div>;
}

function Suggestions({ label, items, disabled, onAsk }: { label: string; items: string[]; disabled: boolean; onAsk: (text: string) => void }) {
  if (!items.length) return null;
  return <div className="space-y-2">
    <p className="text-sm font-medium">{label}</p>
    <div className="flex flex-wrap gap-2">
      {items.map(item => <Button key={item} type="button" variant="outline" size="sm" className="h-auto min-h-9 whitespace-normal text-left" disabled={disabled} onClick={() => onAsk(item)}>{item}</Button>)}
    </div>
  </div>;
}

function AnswerCard({ entry, disabled, onAsk, onRetry }: { entry: ThreadEntry; disabled: boolean; onAsk: (text: string) => void; onRetry: () => void }) {
  const { answer, error } = entry;
  return <Card>
    <CardContent className="space-y-4 pt-6">
      <h2 className="text-base font-semibold">{entry.question}</h2>
      {!answer && !error && <div role="status" className="space-y-2">
        <p className="text-sm text-muted-foreground">Working it out…</p>
        <Skeleton className="h-48 w-full" />
      </div>}
      {error && <div className="space-y-3">
        <p role="alert" className="text-sm text-destructive">{error}</p>
        <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={onRetry}>Ask again</Button>
      </div>}
      {answer?.supported === false && <>
        <p className="text-sm">{answer.message}</p>
        <Suggestions label="Try asking" items={answer.suggestions} disabled={disabled} onAsk={onAsk} />
      </>}
      {answer?.supported && <>
        <p className="text-sm leading-relaxed">{answer.answer}</p>
        {answer.chart !== "table" && <AnswerChart answer={answer} />}
        <AnswerTable answer={answer} />
        <div className="space-y-1 border-t pt-3 text-xs text-muted-foreground">
          <p><span className="font-medium text-foreground">How this was worked out:</span> {answer.explanation}</p>
          <p>AI can get things wrong. Check figures that matter before you act on them.</p>
        </div>
      </>}
    </CardContent>
  </Card>;
}

function AnswerChart({ answer }: { answer: Supported }) {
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

function AnswerTable({ answer }: { answer: Supported }) {
  const { columns, rows, unit, truncated, hidden } = answer.result;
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
    {truncated && <p className="text-xs text-muted-foreground">Showing the top 50.</p>}
    {hidden && <p className="text-xs text-muted-foreground">To protect privacy, values from fewer than 3 people are hidden.</p>}
  </div>;
}
