// The iframe something is drawn in, or null for the editor's own window.
export const frameOf = ({ ownerDocument }: Element) => (ownerDocument === document ? null : ownerDocument.defaultView?.frameElement as HTMLElement | null);
// Where something in the preview is in the editor's window. Inside the iframe, places are counted from its own corner.
export function onScreen(dom: Element, { left, top, bottom }: { left: number; top: number; bottom: number }) {
  const frame = frameOf(dom);
  if (!frame) return { left, top, bottom };
  const box = frame.getBoundingClientRect(), scale = box.width / frame.offsetWidth;
  return { left: box.left + left * scale, top: box.top + top * scale, bottom: box.top + bottom * scale };
}
