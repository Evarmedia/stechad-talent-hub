import type { MouseEvent } from "react";

// The iframe something is drawn in, or null for the editor's own window.
export const frameOf = ({ ownerDocument }: Element) => (ownerDocument === document ? null : ownerDocument.defaultView?.frameElement as HTMLElement | null);
// Where something in the preview is in the editor's window. Inside the iframe, places are counted from its own corner.
export function onScreen(dom: Element, { left, top, bottom }: { left: number; top: number; bottom: number }) {
  const frame = frameOf(dom);
  if (!frame) return { left, top, bottom };
  const box = frame.getBoundingClientRect(), scale = box.width / frame.offsetWidth;
  return { left: box.left + left * scale, top: box.top + top * scale, bottom: box.top + bottom * scale };
}

// A double-click counts once: for half a second the spot that was pressed takes no second press, which would otherwise
// land on whatever has opened or moved there, or take the focus from it.
export function once({ detail, clientX, clientY }: MouseEvent) {
  if (!detail) return; // from the keyboard
  const shield = document.createElement("div");
  shield.style.cssText = `position:fixed;z-index:60;pointer-events:auto;width:32px;height:32px;left:${clientX - 16}px;top:${clientY - 16}px`;
  shield.dataset.once = "";
  shield.addEventListener("pointerdown", (event) => event.stopPropagation());
  shield.addEventListener("mousedown", (event) => event.preventDefault());
  document.body.append(shield); setTimeout(() => shield.remove(), 500);
}
