import { useEffect, useRef, useState, type PointerEvent } from "react";

// Dragging an element of a blank section by its handle, with a mouse or a finger, within its section. Where it would
// land is worked out from the page as it is drawn, so it is the same in both previews.
export type Landing = { column: string; gap: number };
export function useDrag(onDrop: (section: string, id: string, landing: Landing) => void) {
  const [drag, setDrag] = useState<{ id: string; to: Landing | null } | null>(null), stopped = useRef<AbortController>();
  useEffect(() => () => stopped.current?.abort(), []);
  const start = (event: PointerEvent<HTMLElement>, section: string, id: string) => {
    if (event.button) return;
    const grip = event.currentTarget, page = grip.ownerDocument, root = grip.closest("[data-section]")!, pane = page === document ? root.closest("[data-pane]")! : page.scrollingElement!;
    const stop = stopped.current = new AbortController(), { signal } = stop, first = { x: event.clientX, y: event.clientY };
    let { x, y } = first, moved = false, to: Landing | null = null, timer = 0;
    event.preventDefault(); grip.setPointerCapture?.(event.pointerId);
    const aim = () => {
      const away = (column: Element) => { const box = column.getBoundingClientRect(); return Math.hypot(Math.max(box.left - x, 0, x - box.right), Math.max(box.top - y, 0, y - box.bottom)); };
      const column = [...root.querySelectorAll<HTMLElement>("[data-column]")].reduce((best, next) => (away(next) < away(best) ? next : best));
      const gap = [...column.querySelectorAll("[data-element]")].filter((row) => { const box = row.getBoundingClientRect(); return y > box.top + box.height / 2; }).length;
      if (to?.column === column.dataset.column && to.gap === gap) return;
      to = { column: column.dataset.column!, gap }; setDrag({ id, to });
    };
    // Near the top or bottom of the preview the page scrolls along.
    const scroll = () => {
      const box = page === document ? pane.getBoundingClientRect() : { top: 0, bottom: page.defaultView!.innerHeight }, by = y < box.top + 48 ? -10 : y > box.bottom - 48 ? 10 : 0;
      if (by) { pane.scrollTop += by; aim(); }
      timer = requestAnimationFrame(scroll);
    };
    const end = (drop: boolean) => { stop.abort(); cancelAnimationFrame(timer); setDrag(null); if (drop && to) onDrop(section, id, to); };
    signal.addEventListener("abort", () => cancelAnimationFrame(timer));
    grip.addEventListener("pointermove", (next: globalThis.PointerEvent) => {
      x = next.clientX; y = next.clientY;
      // A press that hardly moves is a click.
      if (!moved && Math.hypot(x - first.x, y - first.y) < 5) return;
      if (!moved) { moved = true; timer = requestAnimationFrame(scroll); }
      aim();
    }, { signal });
    grip.addEventListener("pointerup", () => end(true), { signal });
    grip.addEventListener("pointercancel", () => end(false), { signal });
    new Set([document, page]).forEach((target) => target.addEventListener("keydown", (next) => { if (next.key !== "Escape") return; next.preventDefault(); next.stopPropagation(); end(false); }, { signal, capture: true }));
  };
  return { drag, start };
}
