import { useState } from "react";
import { Link } from "react-router-dom";
import { MoreHorizontal } from "lucide-react";
import { Button } from "@stechad/ui/button";
import { Card, CardContent } from "@stechad/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@stechad/ui/dropdown-menu";
import api from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { useRemoteData } from "../../../../../hooks/useRemoteData";
import { periodOf, type Pin, type PinList } from "../askData";
import { AnswerChart, AnswerTable, HIDDEN_ON_SCREEN } from "../askCharts";

// The person's pinned "Ask your data" answers, run again on today's data with no AI. Hidden while it
// loads, when there are none, and when the organization or the person no longer has Ask your data.
export default function PinnedAnswers() {
  const remote = useRemoteData<PinList>("analytics/ask/pins");
  const [shown, setShown] = useState<Pin[] | null>(null), [error, setError] = useState(""), [saving, setSaving] = useState(false);
  const pins = shown ?? remote.data?.pins ?? [];
  if (!remote.data || (remote.error && !shown) || !pins.length) return null;

  // Shows the change at once; if it fails, says so and loads the pins again. One change at a time,
  // so two quick moves can't reach the server out of order.
  const change = async (next: Pin[], request: () => Promise<unknown>) => {
    if (saving) return;
    setShown(next); setError(""); setSaving(true);
    try { await request(); } catch (cause) { setError(getErrorMessage(cause)); setShown(null); remote.reload(); }
    finally { setSaving(false); }
  };
  const move = (index: number, by: -1 | 1) => {
    const next = [...pins];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    void change(next, () => api.putNoId("analytics/ask/pins/order", { pin_ids: next.map(pin => pin.pin_id) }));
  };
  const remove = (pin: Pin) => void change(pins.filter(other => other.pin_id !== pin.pin_id), () => api.delete("analytics/ask/pins", encodeURIComponent(pin.pin_id)));

  return <section aria-labelledby="pinned-answers" className="mb-8 space-y-3">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 id="pinned-answers" className="text-lg font-semibold">Pinned answers</h2>
      <Link to="/admin/ask" className="text-sm font-medium text-primary underline-offset-4 hover:underline">Ask your data</Link>
    </div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {pins.map((pin, index) => <PinCard key={pin.pin_id} pin={pin} saving={saving} first={index === 0} last={index === pins.length - 1}
        onMove={by => move(index, by)} onRemove={() => remove(pin)} />)}
    </div>
  </section>;
}

function PinCard({ pin, saving, first, last, onMove, onRemove }: { pin: Pin; saving: boolean; first: boolean; last: boolean; onMove: (by: -1 | 1) => void; onRemove: () => void }) {
  const link = pin.thread_id ? `/admin/ask?thread=${encodeURIComponent(pin.thread_id)}` : "/admin/ask";
  return <Card className="min-w-0">
    <CardContent className="space-y-3 pt-6">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-base font-semibold">{pin.title}</h3>
          {"result" in pin && <p className="text-xs text-muted-foreground">{periodOf(pin.plan)}</p>}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button type="button" variant="ghost" size="icon" className="-mr-2 -mt-2 h-11 w-11 shrink-0" aria-label={`Options for ${pin.title}`}><MoreHorizontal className="h-4 w-4" aria-hidden /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem disabled={saving || first} onSelect={() => onMove(-1)}>Move earlier</DropdownMenuItem>
            <DropdownMenuItem disabled={saving || last} onSelect={() => onMove(1)}>Move later</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled={saving} className="text-destructive focus:text-destructive" onSelect={onRemove}>Remove</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {/* Told apart by `result`: with strict checks off, TypeScript does not narrow on `available`. */}
      {!("result" in pin) ? <div className="space-y-3">
        <p className="text-sm">No longer available. Your organization's plan or your access no longer covers this question.</p>
        <Button type="button" variant="outline" size="sm" disabled={saving} onClick={onRemove}>Remove</Button>
      </div> : !pin.result.rows.length ? <p className="text-sm text-muted-foreground">Nothing matched in this period.</p>
        : pin.chart !== "table" ? <>
          <AnswerChart answer={pin} />
          {pin.result.hidden && <p className="text-xs text-muted-foreground">{HIDDEN_ON_SCREEN}</p>}
        </>
        : <div className="space-y-2">
          <AnswerTable answer={pin} limit={6} />
          <Link to={link} className="inline-block text-sm font-medium text-primary underline-offset-4 hover:underline">Open in Ask your data</Link>
        </div>}
    </CardContent>
  </Card>;
}
