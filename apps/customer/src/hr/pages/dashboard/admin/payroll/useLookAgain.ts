import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { useKeepFresh } from "../../../../hooks/useKeepFresh";

const CHECK_MS = 5000, CHECKS = 24; // two minutes
// After an answer that never came, what was asked may have been done: read again for two minutes, until the page shows it.
// `checks` is how many times are left before the person has to ask, and null when all is clear.
export function useLookAgain(refresh: () => Promise<void>) {
  const [checks, setChecks] = useState<number | null>(null);
  useKeepFresh(Boolean(checks), async () => { await refresh(); setChecks(left => left && left - 1); }, CHECK_MS);
  return { checks, look: () => { setChecks(CHECKS); void refresh(); }, clear: useCallback(() => setChecks(null), []) };
}
// For a box that goes away by itself: someone who was in it goes on from the heading.
export function useLeaveTo(heading: RefObject<HTMLElement>) {
  const box = useRef<HTMLElement>(null);
  useLayoutEffect(() => { const here = box.current, next = heading.current; return () => { if (here?.contains(document.activeElement)) next?.focus(); }; }, [heading]);
  return box;
}
// No answer at all, or one from something in between: only the server's own refusal says that nothing was done.
export const noAnswer = (cause: unknown) => { const status = (cause as { status?: number } | null)?.status; return !status || status >= 500; };
