import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { RotateCcw, Send, Sparkles } from "lucide-react";
import api from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { Button } from "@stechad/ui/button";
import { Label } from "@stechad/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@stechad/ui/sheet";
import { Textarea } from "@stechad/ui/textarea";
import { useAiAvailable } from "../hr/hooks/useAiAvailable";

type Overview = { actions: { name: string; label: string }[]; suggestions: string[] };
type Turn = { role: "user" | "assistant"; text: string; used?: { label: string }[]; links?: { label: string; path: string }[] };
const list = (items: string[]) => items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}` : items.join("");

// Stechad Assistant (#43): a side panel from the shared header on HR pages, shown when AI is on and the person has actions.
// The conversation lives only in this component: nothing is saved, and switching organization starts over.
export default function AssistantPanel() {
  const { available, organizationId } = useAiAvailable();
  return available && organizationId ? <Assistant key={organizationId} /> : null;
}

function Assistant() {
  const [overview, setOverview] = useState<Overview | null>(null), [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]), [text, setText] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const sequence = useRef(0), log = useRef<HTMLDivElement>(null), box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { void api.get("assistant").then(response => setOverview(response.data as Overview)).catch(() => {}); }, []);
  useEffect(() => { log.current?.scrollTo?.({ top: log.current.scrollHeight }); }, [turns, busy, error]);
  if (!overview?.actions.length) return null;

  const send = async (conversation: Turn[]) => {
    const id = ++sequence.current; setBusy(true); setError("");
    try {
      const answer = (await api.post("assistant", { messages: conversation.map(({ role, text }) => ({ role, text })) })).data as Required<Omit<Turn, "role">> & { reply: string };
      if (id === sequence.current) setTurns([...conversation, { role: "assistant", text: answer.reply, used: answer.used, links: answer.links }]);
    } catch (cause) { if (id === sequence.current) setError(getErrorMessage(cause)); }
    finally { if (id === sequence.current) setBusy(false); }
  };
  const ask = (message: string) => {
    if (busy || !message.trim()) return;
    const conversation: Turn[] = [...turns, { role: "user", text: message.trim() }];
    setTurns(conversation); setText(""); void send(conversation);
  };
  const submit = (event: FormEvent) => { event.preventDefault(); ask(text); };
  const restart = () => { sequence.current++; setTurns([]); setBusy(false); setError(""); setText(""); };

  return <>
    <button type="button" onClick={() => setOpen(true)} className="inline-flex h-11 items-center gap-2 rounded-md border-0 bg-transparent px-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 active:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 md:px-3">
      <Sparkles className="h-5 w-5 text-primary" aria-hidden /><span className="sr-only md:not-sr-only">Assistant</span>
    </button>
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-md" onOpenAutoFocus={event => { event.preventDefault(); box.current?.focus(); }}>
        <SheetHeader className="space-y-1 border-b px-5 py-4 pr-12 text-left">
          <SheetTitle>Stechad Assistant</SheetTitle>
          <SheetDescription>Looks up {list(overview.actions.map(action => action.label))}, with your own access. It can't change anything yet.</SheetDescription>
          {turns.length > 0 && <Button type="button" variant="outline" size="sm" className="w-fit" onClick={restart}><RotateCcw className="mr-2 h-4 w-4" aria-hidden />New conversation</Button>}
        </SheetHeader>
        <div ref={log} role="log" aria-label="Conversation" className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {turns.length === 0 && overview.suggestions.length > 0 && <div className="space-y-2">
            <p className="text-sm font-medium">Try one of these</p>
            {overview.suggestions.map(suggestion => <Button key={suggestion} type="button" variant="outline" className="h-auto min-h-11 w-full justify-start whitespace-normal py-2 text-left font-normal" disabled={busy} onClick={() => ask(suggestion)}>{suggestion}</Button>)}
          </div>}
          {turns.map((turn, index) => turn.role === "user"
            ? <p key={index} className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-lg bg-primary-light px-3 py-2 text-sm">{turn.text}</p>
            : <div key={index} className="max-w-[85%] space-y-2">
              <p className="whitespace-pre-wrap break-words rounded-lg border bg-white px-3 py-2 text-sm">{turn.text}</p>
              {!!turn.used?.length && <p className="text-xs text-muted-foreground">Looked at {list(turn.used.map(item => item.label))}.</p>}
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
