import { useEffect, useRef, useState, type FormEvent } from "react";
import { Sparkles, X } from "lucide-react";
import { Button } from "@stechad/ui/button";
import { Card, CardContent } from "@stechad/ui/card";
import { Input } from "@stechad/ui/input";
import { Label } from "@stechad/ui/label";
import api from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { useAiAvailable } from "../../../hooks/useAiAvailable";
import type { TalentFilter, TalentSearchAnswer } from "./talentSearch";

// "Describe who you need": the AI turns a description into filters on the talent list. Only the filter
// options are sent to the AI, never a talent's profile. Hidden when the organization has no AI.
export default function TalentAiSearch({ filters, onFilters, matching, total }: { filters: TalentFilter[]; onFilters: (filters: TalentFilter[]) => void; matching: number; total: number }) {
  const { available, organizationId } = useAiAvailable();
  const [query, setQuery] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [answer, setAnswer] = useState<TalentSearchAnswer | null>(null);
  const sequence = useRef(0);
  const clear = () => { sequence.current++; setBusy(false); setAnswer(null); setError(""); setQuery(""); onFilters([]); };
  // Another organization's search never carries over: clear the answer, any search on its way, and the filters.
  useEffect(() => clear, [organizationId]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!available) return null;

  const search = async (text: string) => {
    const trimmed = text.trim();
    if (trimmed.length < 3 || busy) return;
    const id = ++sequence.current; setQuery(trimmed); setBusy(true); setError("");
    try {
      const response = await api.post("talents/ai/search", { query: trimmed });
      if (id !== sequence.current) return;
      const next = response.data as TalentSearchAnswer;
      setAnswer(next); onFilters("filters" in next ? next.filters : []);
    } catch (cause) { if (id === sequence.current) setError(getErrorMessage(cause)); }
    finally { if (id === sequence.current) setBusy(false); }
  };
  const submit = (event: FormEvent) => { event.preventDefault(); void search(query); };

  return <Card className="mb-6">
    <CardContent className="space-y-3 pt-6">
      <form onSubmit={submit} className="space-y-2">
        <Label htmlFor="talent-ai-search">Describe who you need</Label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input id="talent-ai-search" maxLength={300} value={query} disabled={busy} onChange={event => setQuery(event.target.value)}
            placeholder="For example: fluent German electricians with 5+ years and a car" />
          <Button type="submit" disabled={busy || query.trim().length < 3} className="shrink-0"><Sparkles className="mr-2 h-4 w-4" aria-hidden />{busy ? "Searching…" : "Search with AI"}</Button>
        </div>
        <p className="text-xs text-muted-foreground">Each search uses one AI request. The AI gets the filter options, never talent profiles. AI can get things wrong, so check the filters it chose.</p>
      </form>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {answer && "filters" in answer && <div className="space-y-2" aria-live="polite">
        {filters.length > 0 ? <>
          <p className="text-sm"><span className="font-medium">{matching} of {total} talents match</span> <span className="text-muted-foreground">“{answer.query}”</span></p>
          <ul className="flex flex-wrap gap-2" aria-label="Filters from the AI">
            {filters.map(filter => <li key={filter.field}>
              <span className="inline-flex min-h-9 items-center gap-1 rounded-full border bg-muted/40 py-1 pl-3 pr-1 text-sm">
                {filter.label}
                <Button type="button" variant="ghost" size="icon" className="h-7 w-7 rounded-full" aria-label={`Remove filter: ${filter.label}`}
                  onClick={() => onFilters(filters.filter(other => other.field !== filter.field))}><X className="h-3.5 w-3.5" aria-hidden /></Button>
              </span>
            </li>)}
          </ul>
        </> : <p className="text-sm text-muted-foreground">All filters removed. Showing all talents.</p>}
      </div>}
      {answer && "message" in answer && <div className="space-y-2" aria-live="polite">
        <p className="text-sm">{answer.message}</p>
        <div className="flex flex-wrap gap-2">
          {answer.suggestions.map(item => <Button key={item} type="button" variant="outline" size="sm" className="h-auto min-h-9 whitespace-normal text-left" disabled={busy} onClick={() => void search(item)}>{item}</Button>)}
        </div>
      </div>}
      {answer && answer.notes.length > 0 && <ul className="space-y-1 text-xs text-muted-foreground">{answer.notes.map(note => <li key={note}>{note}</li>)}</ul>}
      {(answer || error) && <Button type="button" variant="ghost" size="sm" onClick={clear}>Clear</Button>}
    </CardContent>
  </Card>;
}
