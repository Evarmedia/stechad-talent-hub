import { Button } from "@stechad/ui/button";
import { amberBox } from "./runText";

// Stays until it is clear whether `what` was `done`, so it never looks as if nothing happened.
export default function LostAnswer({ what, done, checks, onCheck }: { what: string; done: string; checks: number; onCheck: () => void }) {
  return <div className={amberBox}><div role="status"><p className="font-medium">No answer came back, so {what} may have been {done}</p><p>{checks ? "This page looks every few seconds, and changes by itself if it was." : "This page has stopped checking. Check before you do anything else."}</p></div>
    <Button size="sm" variant="outline" aria-disabled={checks > 0} onClick={() => { if (!checks) onCheck(); }}>{checks ? "Checking…" : `Check whether it was ${done}`}</Button></div>;
}
