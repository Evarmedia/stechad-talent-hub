import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@stechad/ui/button";
import { cn } from "@stechad/ui/lib/utils";
import { Textarea, type TextareaProps } from "@stechad/ui/textarea";
import api from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { useAiAvailable } from "../hooks/useAiAvailable";

const MIN = 20; // the server asks for the same

// The summary written before clocking out, with "Improve with AI" under it when AI is on. The better text goes
// straight into the box, where it can be edited or undone; clocking out saves it. `action` ends the same row.
export default function WorkSummaryBox({ value, onChange, disabled, action, ...props }: Omit<TextareaProps, "value" | "onChange"> & { value: string; onChange: (text: string) => void; action?: ReactNode }) {
  const { available } = useAiAvailable();
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [change, setChange] = useState<{ from: string; to: string } | null>(null);
  const shown = useRef(true); // an answer that comes after clocking out must not fill the next day's box
  useEffect(() => { shown.current = true; return () => { shown.current = false; }; }, []);
  const sending = useRef(disabled); sending.current = disabled; // clocking out took the text already: the box must keep showing what is saved
  const improve = async () => {
    setBusy(true); setError("");
    try {
      const { text } = (await api.post("staff/attendance/ai/summary", { text: value.trim() })).data as { text: string };
      if (shown.current && !sending.current) { setChange({ from: value, to: text }); onChange(text); }
    } catch (cause) { if (shown.current) setError(getErrorMessage(cause)); }
    finally { if (shown.current) setBusy(false); }
  };
  const short = value.trim().length < MIN;
  return <div className="space-y-2">
    <Textarea {...props} value={value} disabled={disabled} readOnly={busy} aria-busy={busy} onChange={(event) => onChange(event.target.value)} />
    {(available || action) && <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      {available && <>
        <Button type="button" variant="outline" size="sm" disabled={disabled || busy || short || value === change?.to} aria-describedby="improve-summary-hint" onClick={() => void improve()}>{busy ? "Improving…" : "Improve with AI"}</Button>
        {change && !busy && <Button type="button" variant="link" size="sm" className="border-0 px-1" disabled={disabled} onClick={() => { onChange(change.from); setChange(null); }}>Undo</Button>}
        <p id="improve-summary-hint" role="status" className={cn("text-xs text-text-muted", action && "min-w-40 flex-1")}>{change ? "Check it before you clock out." : short ? `Type at least ${MIN} characters to improve it with AI.` : ""}</p>
      </>}
      {action && <div className="ml-auto">{action}</div>}
    </div>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </div>;
}
