import { useEffect, useRef } from "react";

// While `on`, calls `read` when this tab comes back on screen and, given `every`, that many milliseconds after each
// answer. One read at a time, and none while the tab is hidden or once the person has signed out.
export function useKeepFresh(on: boolean, read: () => unknown, every?: number) {
  const latest = useRef(read);
  useEffect(() => { latest.current = read; });
  useEffect(() => {
    if (!on) return;
    let timer: ReturnType<typeof setTimeout> | undefined, reading = false, stopped = false;
    const wait = () => { clearTimeout(timer); if (every && !stopped && !document.hidden) timer = setTimeout(() => void now(), every); };
    const now = async () => {
      clearTimeout(timer);
      if (reading || stopped || document.hidden) return;
      reading = true;
      try { await latest.current(); } finally { reading = false; }
      wait();
    };
    const stop = () => { stopped = true; clearTimeout(timer); };
    const shown = () => void now();
    wait();
    document.addEventListener("visibilitychange", shown); window.addEventListener("stechad:signed-out", stop);
    return () => { stop(); document.removeEventListener("visibilitychange", shown); window.removeEventListener("stechad:signed-out", stop); };
  }, [on, every]);
}
