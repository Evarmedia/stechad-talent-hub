import { useRef, useState, type FormEvent } from "react";
import { History, Trash2 } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, XAxis, YAxis } from "recharts";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@stechad/ui/alert-dialog";
import { Button } from "@stechad/ui/button";
import { cn } from "@stechad/ui/lib/utils";
import { Card, CardContent } from "@stechad/ui/card";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@stechad/ui/chart";
import { Label } from "@stechad/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@stechad/ui/sheet";
import { Skeleton } from "@stechad/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@stechad/ui/table";
import { Textarea } from "@stechad/ui/textarea";
import api from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { useRemoteData } from "../../../../hooks/useRemoteData";
import { MAX_QUESTIONS, chartData, type Supported, colour, formatValue, fromSaved, shortDate, type AskAnswer, type AskOpenedThread, type AskOverview, type AskThreadList, type ThreadEntry } from "./askData";


// "Ask your data": a question about the organization's HR data becomes a chart and a table. Only totals
// are worked out, never figures about one person. Each question is saved in the asker's private
// history; a thread holds up to 10 questions, and follow-ups name the saved thread, not the numbers.
export default function AskData() {
  const overview = useRemoteData<AskOverview>("analytics/ask");
  const history = useRemoteData<AskThreadList>(overview.data ? "analytics/ask/threads" : null);
  const [question, setQuestion] = useState("");
  const [thread, setThread] = useState<ThreadEntry[]>([]);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [opening, setOpening] = useState(false), [historyError, setHistoryError] = useState(""), [deleteError, setDeleteError] = useState(""), [sheetOpen, setSheetOpen] = useState(false);
  // `screen` counts what the page shows (a new thread, an opened one): late replies for an earlier screen are dropped.
  const nextId = useRef(0), screen = useRef(0);
  const busy = opening || thread.some(entry => !entry.answer && !entry.error && !entry.unavailable);
  const left = MAX_QUESTIONS - thread.length;

  const ask = async (text: string, earlier = thread) => {
    const trimmed = text.trim();
    if (trimmed.length < 3 || busy || earlier.length >= MAX_QUESTIONS) return;
    const id = ++nextId.current, current = screen.current;
    setThread([...earlier, { id, question: trimmed }]); setQuestion("");
    const settle = (patch: Partial<ThreadEntry>) => setThread(entries => entries.map(entry => entry.id === id ? { ...entry, ...patch } : entry));
    try {
      const response = await api.post("analytics/ask", { question: trimmed, ...(threadId ? { thread_id: threadId } : {}) });
      if (current !== screen.current) return;
      const answer = response.data as AskAnswer & { thread_id: string };
      settle({ answer }); setThreadId(answer.thread_id); history.reload();
    } catch (cause) { if (current === screen.current) settle({ error: getErrorMessage(cause) }); }
  };
  const submit = (event: FormEvent) => { event.preventDefault(); void ask(question); };
  const retry = (entry: ThreadEntry) => void ask(entry.question, thread.filter(other => other.id !== entry.id));
  const startNew = () => { screen.current++; setThread([]); setThreadId(null); setHistoryError(""); };
  const open = async (id: string) => {
    const current = ++screen.current; setOpening(true); setHistoryError(""); setSheetOpen(false); setThread([]); setThreadId(id);
    try {
      const response = await api.get(`analytics/ask/threads/${encodeURIComponent(id)}`);
      if (current === screen.current) setThread(fromSaved((response.data as AskOpenedThread).entries, () => ++nextId.current));
    } catch (cause) { if (current === screen.current) { setThreadId(null); setHistoryError(getErrorMessage(cause)); history.reload(); } }
    finally { if (current === screen.current) setOpening(false); }
  };
  const remove = async (id?: string) => {
    const current = screen.current, shown = threadId; setDeleteError("");
    try {
      await (id ? api.delete("analytics/ask/threads", encodeURIComponent(id)) : api.deleteCollection("analytics/ask/threads"));
      if (current === screen.current && (!id || id === shown)) startNew();
    } catch (cause) { setDeleteError(getErrorMessage(cause)); }
    history.reload();
  };
  const historyList = (heading: boolean) => history.data && <HistoryList heading={heading} error={deleteError} list={history.data} openId={threadId} disabled={busy} onOpen={id => void open(id)} onDelete={id => void remove(id)} onDeleteAll={() => void remove()} />;

  return <div className="space-y-6 p-4 md:p-8">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-primary">Ask your data</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Ask about leave, attendance, expenses, hiring and more. Answers come back as a short summary, a chart and a table, built from totals only, never from one person's records.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {history.data && <Button type="button" variant="outline" className="lg:hidden" onClick={() => setSheetOpen(true)}><History className="mr-2 h-4 w-4" aria-hidden />History</Button>}
        {(thread.length > 0 || threadId) && <Button type="button" variant="outline" disabled={busy} onClick={startNew}>Start a new thread</Button>}
      </div>
    </div>

    {overview.loading ? <Skeleton className="h-40 w-full" /> : overview.error ? <Card><CardContent className="pt-6">
      <p role="alert" className="text-sm">{overview.error}</p>
      <Button type="button" variant="ghost" className="mt-3" onClick={overview.reload}>Try again</Button>
    </CardContent></Card> : <div className={cn("grid gap-6", history.data && "lg:grid-cols-[minmax(0,1fr)_18rem]")}>
      <div className="min-w-0 space-y-6">
        {historyError && <p role="alert" className="text-sm text-destructive">{historyError}</p>}
        {opening && <Card><CardContent className="pt-6"><div role="status" className="space-y-2"><p className="text-sm text-muted-foreground">Opening the thread…</p><Skeleton className="h-48 w-full" /></div></CardContent></Card>}
        {thread.map(entry => <AnswerCard key={entry.id} entry={entry} disabled={busy || left <= 0} onAsk={text => void ask(text)} onRetry={() => retry(entry)} />)}

        {!opening && <Card>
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
        </Card>}
      </div>
      {history.data && <aside className="hidden lg:block"><Card><CardContent className="pt-6">{historyList(true)}</CardContent></Card></aside>}
    </div>}

    {history.data && <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-sm">
        <SheetHeader><SheetTitle>Your history</SheetTitle><SheetDescription>{PRIVACY}</SheetDescription></SheetHeader>
        <div className="mt-4">{historyList(false)}</div>
      </SheetContent>
    </Sheet>}
  </div>;
}

// Shown with the history: the app shows it to no one else, but organization exports carry the question text.
const PRIVACY = "Only you see your history here. Organization data exports include the question text, without names or dates.";

function HistoryList({ heading, error, list, openId, disabled, onOpen, onDelete, onDeleteAll }: { heading: boolean; error: string; list: AskThreadList; openId: string | null; disabled: boolean; onOpen: (id: string) => void; onDelete: (id: string) => void; onDeleteAll: () => void }) {
  return <div className="space-y-3">
    {heading && <h2 className="text-base font-semibold">Your history</h2>}
    {list.threads.length === 0 ? <p className="text-sm text-muted-foreground">Questions you ask are saved here.</p> : <ul className="-mx-2 space-y-1">
      {list.threads.map(item => <li key={item.thread_id} className={cn("flex items-start gap-1 rounded-md", item.thread_id === openId && "bg-muted")}>
        <button type="button" disabled={disabled} aria-current={item.thread_id === openId ? "true" : undefined}
          className="min-h-11 min-w-0 flex-1 rounded-md px-2 py-1.5 text-left hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          onClick={() => onOpen(item.thread_id)}>
          <span className="line-clamp-2 text-sm">{item.title}</span>
          <span className="text-xs text-muted-foreground">{shortDate(item.updated_at)} · {item.questions} {item.questions === 1 ? "question" : "questions"}</span>
        </button>
        <Button type="button" variant="ghost" size="icon" className="h-11 w-11 shrink-0 text-muted-foreground" disabled={disabled} aria-label={`Delete thread: ${item.title}`} onClick={() => onDelete(item.thread_id)}><Trash2 className="h-4 w-4" aria-hidden /></Button>
      </li>)}
    </ul>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <p className="text-xs text-muted-foreground">Keeps your last {list.limit} threads. {heading && PRIVACY}</p>
    {list.threads.length > 0 && <AlertDialog>
      <AlertDialogTrigger asChild><Button type="button" variant="ghost" size="sm" className="-ml-2 text-destructive hover:text-destructive" disabled={disabled}>Delete all history</Button></AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>Delete all your history?</AlertDialogTitle><AlertDialogDescription>This deletes all {list.threads.length} saved {list.threads.length === 1 ? "thread" : "threads"} in this organization. It can't be undone.</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel>Keep history</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={onDeleteAll}>Delete all history</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>}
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
      {!answer && !error && !entry.unavailable && <div role="status" className="space-y-2">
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
      {entry.unavailable && <>
        <p className="text-sm">No longer available. Your organization's plan or your access no longer covers this question.</p>
        <SavedSummary askedOn={entry.askedOn} summary={entry.unavailable.summary} />
      </>}
      {answer?.supported && <>
        {entry.askedOn ? <SavedSummary askedOn={entry.askedOn} summary={answer.answer} /> : <p className="text-sm leading-relaxed">{answer.answer}</p>}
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

// The summary written when a reopened question was first asked; the figures below it are today's.
function SavedSummary({ askedOn, summary }: { askedOn?: string; summary: string }) {
  return <div className="space-y-1">
    <p className="text-xs font-medium text-muted-foreground">Summary when asked{askedOn ? `, ${shortDate(askedOn)}` : ""}</p>
    <p className="text-sm leading-relaxed">{summary}</p>
  </div>;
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
