import { useEffect, useRef, useState } from "react";
import { getErrorMessage } from "@stechad/platform-client/errors";

// One AI action shown in a preview dialog: busy, error and result states. Closing, or a change of
// `scope` (the active organization), drops any answer still on its way.
export function useAiRequest<T>(scope?: string | null) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false);
  const [result, setResult] = useState<T | null>(null), [error, setError] = useState("");
  const sequence = useRef(0);
  const close = () => { sequence.current++; setOpen(false); setBusy(false); };
  useEffect(() => { sequence.current++; setOpen(false); setBusy(false); setResult(null); }, [scope]);
  const run = async (request: () => Promise<T>) => {
    const id = ++sequence.current; setOpen(true); setBusy(true); setError(""); setResult(null);
    try { const value = await request(); if (id === sequence.current) setResult(value); }
    catch (cause) { if (id === sequence.current) setError(getErrorMessage(cause)); }
    finally { if (id === sequence.current) setBusy(false); }
  };
  return { open, busy, result, error, run, close };
}
