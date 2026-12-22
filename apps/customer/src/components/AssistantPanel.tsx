import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, FileText, RotateCcw, Send, Sparkles } from "lucide-react";
import api from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { Button } from "@stechad/ui/button";
import { Label } from "@stechad/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@stechad/ui/sheet";
import { Textarea } from "@stechad/ui/textarea";
import { useAiAvailable } from "../hr/hooks/useAiAvailable";
import { useAuthContext } from "../hooks/useAuthContext";
import { announceWorkforceChange } from "../hr/lib/workforceChanged";
import { OPEN_ASSISTANT, announceDataAnswers } from "../lib/openAssistant";
import { AnswerActions, AnswerChart, AnswerTable } from "../hr/pages/dashboard/admin/askCharts";
import type { AnswerSource, Supported } from "../hr/pages/dashboard/admin/askData";

type Overview = { actions: { name: string; label: string; changes?: boolean }[]; suggestions: string[] };
// A change the assistant proposes (8c): built by the server from real records; Confirm sends `request`, the page's own request.
// `preview` (8e work report) returns the exact PDF Confirm would send, and changes nothing.
type Proposal = { title: string; lines: [string, string][]; confirm: string; done: string; request: { method: "post" | "put"; path: string; body: Record<string, unknown>; location?: boolean }; preview?: { method: "post"; path: string; body: Record<string, unknown> } };
type CardState = { status: "open" | "sending" | "done" | "cancelled"; error?: string };
// A data answer (Q72): the saved Ask your data answer, shown with its chart and table; `full_size` when the person can open Data answers.
type DataAnswer = AnswerSource & Omit<Supported, "supported"> & { full_size: boolean };
type Turn = { role: "user" | "assistant"; text: string; used?: { label: string }[]; links?: { label: string; path: string }[]; answers?: DataAnswer[]; proposal?: Proposal; card?: CardState };

const list = (items: string[]) => items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}` : items.join("");

// The browser location, only when the person shares it: the same rule as the Clock in button.
const browserLocation = (shared: boolean | undefined) => new Promise<Record<string, number>>((resolve) => {
  if (!shared || !navigator.geolocation) return resolve({});
  navigator.geolocation.getCurrentPosition(({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy }), () => resolve({}), { enableHighAccuracy: true, timeout: 10000 });
});
// What the AI reads back about a card, so it never claims an unconfirmed change was made.
const forAi = (turn: Turn) => !turn.proposal ? turn.text : `${turn.text} [${turn.proposal.title}: ${turn.card?.status === "done" ? `confirmed. ${turn.proposal.done}` : turn.card?.status === "cancelled" ? "cancelled by the person" : "not confirmed"}]`;

// Stechad Assistant (#43): a side panel from the shared header on HR pages, shown when AI is on and the person has actions.
// The conversation lives only in this component: nothing is saved, and switching organization starts over.
export default function AssistantPanel() {
  const { available, organizationId } = useAiAvailable();
  return available && organizationId ? <Assistant key={organizationId} /> : null;
}

function Assistant() {
  const [overview, setOverview] = useState<Overview | null>(null), [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]), [text, setText] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const { user } = useAuthContext();
  const sequence = useRef(0), conversationId = useRef(0), log = useRef<HTMLDivElement>(null), box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { void api.get("assistant").then(response => setOverview(response.data as Overview)).catch(() => {}); }, []);
  // A new answer scrolls into view from its top, so a long one (a chart, a card) never hides its own reply.
  const count = turns.length, answered = turns.at(-1)?.role === "assistant";
  useEffect(() => {
    const answer = answered && !busy && !error ? [...(log.current?.querySelectorAll<HTMLElement>("[data-turn]") ?? [])].at(-1) : null;
    if (answer && log.current) log.current.scrollTo?.({ top: answer.offsetTop - log.current.offsetTop - 16 });
    else log.current?.scrollTo?.({ top: log.current.scrollHeight });
  }, [count, answered, busy, error]);
  useEffect(() => { const show = () => setOpen(true); window.addEventListener(OPEN_ASSISTANT, show); return () => window.removeEventListener(OPEN_ASSISTANT, show); }, []);
  if (!overview?.actions.length) return null;

  const send = async (conversation: Turn[]) => {
    const id = ++sequence.current; setBusy(true); setError("");
    try {
      const answer = (await api.post("assistant", { messages: conversation.map(turn => ({ role: turn.role, text: forAi(turn) })) })).data as Pick<Turn, "used" | "links" | "answers" | "proposal"> & { reply: string };
      // Merge into the latest turns: a card may have been confirmed or cancelled while this answer was on its way.
      if (id === sequence.current && answer.answers?.length) announceDataAnswers();
      if (id === sequence.current) setTurns(current => [...current, { role: "assistant", text: answer.reply, used: answer.used, links: answer.links, answers: answer.answers, ...(answer.proposal && { proposal: answer.proposal, card: { status: "open" } }) }]);
    } catch (cause) { if (id === sequence.current) setError(getErrorMessage(cause)); }
    finally { if (id === sequence.current) setBusy(false); }
  };
  const ask = (message: string) => {
    if (busy || !message.trim()) return;
    const conversation: Turn[] = [...turns, { role: "user", text: message.trim() }];
    setTurns(conversation); setText(""); void send(conversation);
  };
  const submit = (event: FormEvent) => { event.preventDefault(); ask(text); };
  // `conversationId` changes on New conversation, so a confirm still running never touches the new conversation's cards.
  const setCard = (index: number, card: CardState, from = conversationId.current) => { if (from === conversationId.current) setTurns(current => current.map((turn, at) => at === index ? { ...turn, card } : turn)); };
  const settle = (index: number, card: CardState) => { setCard(index, card); box.current?.focus(); }; // the card's buttons go: keep focus in the panel
  const confirm = async (index: number, { request }: Proposal) => {
    const from = conversationId.current;
    setCard(index, { status: "sending" });
    try {
      const body = { ...request.body, ...(request.location ? await browserLocation(user?.location_sharing_enabled) : {}) };
      await (request.method === "put" ? api.putNoId(request.path, body) : api.post(request.path, body));
      announceWorkforceChange();
      if (from === conversationId.current) settle(index, { status: "done" });
    } catch (cause) { setCard(index, { status: "open", error: getErrorMessage(cause) }, from); }
  };
  const restart = () => { sequence.current++; conversationId.current++; setTurns([]); setBusy(false); setError(""); setText(""); };

  return <>
    <Button type="button" variant="ghost" className="min-h-11 gap-2 px-2 md:px-3" onClick={() => setOpen(true)}>
      <Sparkles className="h-5 w-5 text-primary" aria-hidden /><span className="sr-only md:not-sr-only">Assistant</span>
    </Button>
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-md" onOpenAutoFocus={event => { event.preventDefault(); box.current?.focus(); }}>
        <SheetHeader className="space-y-1 border-b px-5 py-4 pr-12 text-left">
          <SheetTitle>Stechad Assistant</SheetTitle>
          <SheetDescription>{describe(overview)}</SheetDescription>
          {turns.length > 0 && <Button type="button" variant="outline" size="sm" className="w-fit" onClick={restart}><RotateCcw className="mr-2 h-4 w-4" aria-hidden />New conversation</Button>}
        </SheetHeader>
        <div ref={log} role="log" aria-label="Conversation" className="relative flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {turns.length === 0 && overview.suggestions.length > 0 && <div className="space-y-2">
            <p className="text-sm font-medium">Try one of these</p>
            {overview.suggestions.map(suggestion => <Button key={suggestion} type="button" variant="outline" className="h-auto min-h-11 w-full justify-start whitespace-normal py-2 text-left font-normal" disabled={busy} onClick={() => ask(suggestion)}>{suggestion}</Button>)}
          </div>}
          {turns.map((turn, index) => turn.role === "user"
            ? <p key={index} className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-lg bg-primary-light px-3 py-2 text-sm">{turn.text}</p>
            : <div key={index} data-turn className={`${turn.proposal || turn.answers?.length ? "w-full" : "max-w-[85%]"} space-y-2`}>
              <p className="whitespace-pre-wrap break-words rounded-lg border bg-white px-3 py-2 text-sm">{turn.text}</p>
              {turn.proposal && turn.card && <ConfirmCard proposal={turn.proposal} card={turn.card} onConfirm={() => void confirm(index, turn.proposal!)} onCancel={() => settle(index, { status: "cancelled" })} />}
              {!!turn.used?.length && <p className="text-xs text-muted-foreground">Looked at {list(turn.used.map(item => item.label))}.</p>}
              {turn.answers?.map(answer => <DataAnswerView key={`${answer.thread_id}-${answer.entry}`} answer={answer} onLeave={() => setOpen(false)} />)}
              {!!turn.links?.length && <div className="flex flex-wrap gap-2">{turn.links.map(link => <Button key={link.path} asChild variant="outline" size="sm" className="min-h-11"><Link to={link.path} onClick={() => setOpen(false)}>{link.label}</Link></Button>)}</div>}
            </div>)}
          {busy && <p role="status" className="text-sm text-muted-foreground motion-safe:animate-pulse">Working it out…</p>}
          {error && <div role="alert" className="space-y-2 rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            <p>{error}</p>
            <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => void send(turns)}>Try again</Button>
          </div>}
        </div>
        <form onSubmit={submit} className="space-y-2 border-t px-5 py-4">
          <Label htmlFor="assistant-message">Your message</Label>
          <Textarea ref={box} id="assistant-message" rows={2} maxLength={2000} value={text} disabled={busy}
            placeholder="For example: How many leave days do I have left?"
            onChange={event => setText(event.target.value)}
            onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); ask(text); } }} />
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">AI can get things wrong. Nothing here is saved.</p>
            <Button type="submit" className="min-h-11 shrink-0" disabled={busy || !text.trim()}><Send className="mr-2 h-4 w-4" aria-hidden />Send</Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  </>;
}

function describe({ actions }: Overview) {
  const labels = (changes: boolean) => list(actions.filter(action => Boolean(action.changes) === changes).map(action => action.label));
  const looks = labels(false), helps = labels(true);
  return helps ? `Looks up ${looks} and helps with ${helps}, with your own access. Nothing changes until you press Confirm.` : `Looks up ${looks}, with your own access.`;
}

// Opens the PDF in a new tab. The tab is opened on the click itself, before the request, so popup blockers allow it.
async function openPreview({ path, body }: NonNullable<Proposal["preview"]>) {
  const tab = window.open("", "_blank");
  try {
    const file = await api.api.post(`/${path}`, body, { responseType: "blob" }) as unknown as Blob; // the client's interceptor returns the body
    const url = URL.createObjectURL(file);
    if (tab) tab.location.href = url; else window.location.assign(url);
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (cause) { tab?.close(); throw cause; }
}

function ConfirmCard({ proposal, card, onConfirm, onCancel }: { proposal: Proposal; card: CardState; onConfirm: () => void; onCancel: () => void }) {
  const open = card.status === "open" || card.status === "sending";
  const heading = useId();
  const [previewing, setPreviewing] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const preview = async () => {
    setPreviewing(true); setPreviewError("");
    // shortcut: a blob request's error body is dropped by the shared client, so one message for every failure.
    try { await openPreview(proposal.preview!); } catch { setPreviewError("The preview could not be opened. Try again, or ask the Assistant for a new draft."); } finally { setPreviewing(false); }
  };
  return <section aria-labelledby={heading} className={`space-y-3 rounded-lg border bg-white p-4 ${open ? "border-primary/40 shadow-sm" : ""}`}>
    <h3 id={heading} className="text-sm font-semibold">{proposal.title}</h3>
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
      {proposal.lines.map(([label, value]) => <div key={label} className="contents"><dt className="text-muted-foreground">{label}</dt><dd className="whitespace-pre-wrap break-words">{value}</dd></div>)}
    </dl>
    {(card.error || previewError) && <p role="alert" className="text-sm text-destructive">{card.error || previewError}</p>}
    {open && <div className="flex flex-wrap gap-2">
      <Button type="button" className="min-h-11" disabled={card.status === "sending"} onClick={onConfirm}>{card.status === "sending" ? "Confirming…" : proposal.confirm}</Button>
      {proposal.preview && <Button type="button" variant="outline" className="min-h-11 gap-2" disabled={card.status === "sending" || previewing} onClick={() => void preview()}><FileText className="h-4 w-4" aria-hidden />{previewing ? "Opening…" : "Preview PDF"}</Button>}
      <Button type="button" variant="outline" className="min-h-11" disabled={card.status === "sending"} onClick={onCancel}>Cancel</Button>
    </div>}
    {card.status === "done" && <p role="status" className="flex items-center gap-2 text-sm font-medium text-green-700"><CheckCircle2 className="h-4 w-4" aria-hidden />{proposal.done}</p>}
    {card.status === "cancelled" && <p role="status" className="text-sm text-muted-foreground">Cancelled. Nothing was changed.</p>}
  </section>;
}

// A data answer's chart and table, with Pin, downloads and Open full size (the Data answers page). Pins are made
// from the saved answer; the server refuses past the limit, and that message shows here.
function DataAnswerView({ answer, onLeave }: { answer: DataAnswer; onLeave: () => void }) {
  const [pinned, setPinned] = useState(false), heading = useId();
  const supported: Supported = { ...answer, supported: true };
  return <section aria-labelledby={heading} className="min-w-0 space-y-3 rounded-lg border bg-white p-4">
    <h3 id={heading} className="text-sm font-semibold">{answer.title}</h3>
    {answer.chart !== "table" && <AnswerChart answer={supported} />}
    <AnswerTable answer={supported} limit={8} />
    {answer.result.rows.length > 8 && <p className="text-xs text-muted-foreground">First 8 of {answer.result.rows.length} rows. {answer.full_size ? "Open full size or download" : "Download"} to see them all.</p>}
    <p className="text-xs text-muted-foreground"><span className="font-medium text-foreground">How this was worked out:</span> {answer.explanation}</p>
    {/* Pins live on the admin dashboard: only for people who can open it, like Open full size. */}
    <AnswerActions answer={supported} pinned={pinned} pinsFull={false} pinLimit={8} canPin={answer.full_size}
      onPin={async () => { await api.post("analytics/ask/pins", { thread_id: answer.thread_id, entry: answer.entry }); setPinned(true); announceDataAnswers(); }} />
    {answer.full_size && <Button asChild variant="outline" size="sm" className="min-h-11"><Link to={`/admin/ask?thread=${encodeURIComponent(answer.thread_id)}`} onClick={onLeave}>Open full size</Link></Button>}
  </section>;
}
