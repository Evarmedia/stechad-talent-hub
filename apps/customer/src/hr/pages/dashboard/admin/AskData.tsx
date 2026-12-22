import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { History, Sparkles, Trash2 } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@stechad/ui/alert-dialog";
import { Button } from "@stechad/ui/button";
import { cn } from "@stechad/ui/lib/utils";
import { Card, CardContent } from "@stechad/ui/card";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@stechad/ui/sheet";
import { Skeleton } from "@stechad/ui/skeleton";
import api from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { useRemoteData } from "../../../../hooks/useRemoteData";
import { useAiAvailable } from "../../../hooks/useAiAvailable";
import { DATA_ANSWERS_CHANGED, openAssistant } from "../../../../lib/openAssistant";
import { fromSaved, shortDate, type AnswerSource, type AskOpenedThread, type AskOverview, type AskThreadList, type PinSource, type ThreadEntry } from "./askData";
import { AnswerActions, AnswerChart, AnswerTable, type PinProps } from "./askCharts";

// Data answers (was Ask your data): the answers to data questions asked in the Stechad Assistant (Q71), saved per
// person. Opening one runs its saved plan on today's data with no AI; answers can be pinned and downloaded here.
export default function AskData() {
  const overview = useRemoteData<AskOverview>("analytics/ask");
  const history = useRemoteData<AskThreadList>(overview.data ? "analytics/ask/threads" : null);
  const { available } = useAiAvailable();
  const [thread, setThread] = useState<ThreadEntry[]>([]);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [opening, setOpening] = useState(false), [historyError, setHistoryError] = useState(""), [deleteError, setDeleteError] = useState(""), [sheetOpen, setSheetOpen] = useState(false);
  // `screen` counts what the page shows: late replies for an earlier one are dropped.
  const screen = useRef(0), nextId = useRef(0);
  const [pinned, setPinned] = useState<PinSource[] | null>(null);
  const pins = pinned ?? overview.data?.pins ?? [], pinLimit = overview.data?.pin_limit ?? 8;
  const pinOf = (source?: AnswerSource) => source && pins.find(pin => pin.thread_id === source.thread_id && pin.entry === source.entry);

  const close = () => { screen.current++; setThread([]); setThreadId(null); setHistoryError(""); };
  const open = async (id: string) => {
    const current = ++screen.current; setOpening(true); setHistoryError(""); setSheetOpen(false); setThread([]); setThreadId(id);
    try {
      const response = await api.get(`analytics/ask/threads/${encodeURIComponent(id)}`);
      if (current === screen.current) setThread(fromSaved(id, (response.data as AskOpenedThread).entries, () => ++nextId.current));
    } catch (cause) { if (current === screen.current) { setThreadId(null); setHistoryError(getErrorMessage(cause)); history.reload(); } }
    finally { if (current === screen.current) setOpening(false); }
  };
  const remove = async (id?: string) => {
    const current = screen.current, shown = threadId; setDeleteError("");
    try {
      await (id ? api.delete("analytics/ask/threads", encodeURIComponent(id)) : api.deleteCollection("analytics/ask/threads"));
      if (current === screen.current && (!id || id === shown)) close();
    } catch (cause) { setDeleteError(getErrorMessage(cause)); }
    history.reload();
  };
  const pin = async (source: AnswerSource) => {
    const made = (await api.post("analytics/ask/pins", source)).data as PinSource;
    setPinned([...pins.filter(item => item.pin_id !== made.pin_id), made]);
  };
  // /admin/ask?thread=… (from a pin or the Assistant's "Open full size") opens that answer once the page is ready.
  const [params, setParams] = useSearchParams();
  const linked = params.get("thread");
  useEffect(() => {
    if (!overview.data || !linked) return;
    setParams(next => { next.delete("thread"); return next; }, { replace: true });
    void open(linked);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per link
  }, [overview.data, linked]);
  const historyList = (heading: boolean) => history.data && <HistoryList heading={heading} error={deleteError} list={history.data} openId={threadId} disabled={opening} onOpen={id => void open(id)} onDelete={id => void remove(id)} onDeleteAll={() => void remove()} />;
  // Answers asked or pinned in the panel show up here without a reload.
  const reloadHistory = history.reload;
  useEffect(() => {
    const reload = () => { reloadHistory(); void api.get("analytics/ask").then(response => setPinned((response.data as AskOverview).pins)).catch(() => {}); }; // quietly: no skeleton over an open answer
    window.addEventListener(DATA_ANSWERS_CHANGED, reload);
    return () => window.removeEventListener(DATA_ANSWERS_CHANGED, reload);
  }, [reloadHistory]);
  const askButton = available && overview.data && <Button type="button" onClick={openAssistant}><Sparkles className="mr-2 h-4 w-4" aria-hidden />Ask in the Assistant</Button>;

  return <div className="space-y-6 p-4 md:p-8">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-primary">Data answers</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Answers to the data questions you ask the Stechad Assistant, with today's figures: a chart and a table, built from totals only, never from one person's records. Pin them to your dashboard or download them.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {history.data && <Button type="button" variant="outline" className="lg:hidden" onClick={() => setSheetOpen(true)}><History className="mr-2 h-4 w-4" aria-hidden />History</Button>}
        {threadId && <Button type="button" variant="outline" disabled={opening} onClick={close}>Close answer</Button>}
        {askButton}
      </div>
    </div>

    {overview.loading ? <Skeleton className="h-40 w-full" /> : overview.error ? <Card><CardContent className="pt-6">
      <p role="alert" className="text-sm">{overview.error}</p>
      <Button type="button" variant="ghost" className="mt-3" onClick={overview.reload}>Try again</Button>
    </CardContent></Card> : <div className={cn("grid gap-6", history.data && "lg:grid-cols-[minmax(0,1fr)_18rem]")}>
      <div className="min-w-0 space-y-6">
        {historyError && <p role="alert" className="text-sm text-destructive">{historyError}</p>}
        {opening && <Card><CardContent className="pt-6"><div role="status" className="space-y-2"><p className="text-sm text-muted-foreground">Opening the answer…</p><Skeleton className="h-48 w-full" /></div></CardContent></Card>}
        {thread.map(entry => <AnswerCard key={entry.id} entry={entry}
          pinned={Boolean(pinOf(entry.source))} pinsFull={pins.length >= pinLimit} pinLimit={pinLimit} onPin={() => entry.source ? pin(entry.source) : Promise.resolve()} />)}
        {!opening && !threadId && <Card><CardContent className="space-y-3 pt-6">
          <h2 className="text-base font-semibold">Ask in the Stechad Assistant</h2>
          <p className="text-sm text-muted-foreground">Ask the Assistant a question such as "How many leave days did each department take this year?". Its answer shows there with a chart and table, and is saved here. Open a saved answer from your history to see today's figures.</p>
          {overview.data && <p className="text-xs text-muted-foreground">Covers {overview.data.areas.join(", ")}.{overview.data.not_in_plan.length > 0 && ` Not in your plan: ${overview.data.not_in_plan.join(", ")}.`}</p>}
          {askButton}
        </CardContent></Card>}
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
    {list.threads.length === 0 ? <p className="text-sm text-muted-foreground">Data questions you ask the Assistant are saved here.</p> : <ul className="-mx-2 space-y-1">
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

function AnswerCard({ entry, ...pinProps }: { entry: ThreadEntry } & PinProps) {
  const { answer } = entry;
  return <Card>
    <CardContent className="space-y-4 pt-6">
      <h2 className="text-base font-semibold">{entry.question}</h2>
      {answer?.supported === false && <p className="text-sm">{answer.message}</p>}
      {entry.unavailable && <>
        <p className="text-sm">No longer available. Your organization's plan or your access no longer covers this question.</p>
        <SavedSummary askedOn={entry.askedOn} summary={entry.unavailable.summary} />
      </>}
      {answer?.supported && <>
        <SavedSummary askedOn={entry.askedOn} summary={answer.answer} />
        {answer.chart !== "table" && <AnswerChart answer={answer} />}
        <AnswerTable answer={answer} />
        <div className="space-y-1 border-t pt-3 text-xs text-muted-foreground">
          <p><span className="font-medium text-foreground">How this was worked out:</span> {answer.explanation}</p>
          <p>AI can get things wrong. Check figures that matter before you act on them.</p>
        </div>
        {entry.source && <AnswerActions answer={answer} {...pinProps} />}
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
