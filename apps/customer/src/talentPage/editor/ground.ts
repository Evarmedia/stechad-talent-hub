// The colours a text really has on the page, read from what is drawn, so any theme, section or card is covered.
const hex = (css: string) => {
  const parts = css.match(/[\d.]+/g)?.map(Number);
  return parts && parts.length >= 3 && (parts[3] ?? 1) > 0.5 ? `#${parts.slice(0, 3).map((part) => Math.round(part).toString(16).padStart(2, "0")).join("")}` : undefined;
};
export function groundOf(element: Element | null): string | undefined {
  for (let node = element; node; node = node.parentElement) { const found = hex(getComputedStyle(node).backgroundColor); if (found) return found; }
  return undefined;
}
export const textColorOf = (element: Element | null) => (element ? hex(getComputedStyle(element).color) : undefined);
