// Rich text as the page stores it: a strict subset of Tiptap JSON (contract in Evarmedia/stechad-talent-hub#148).
// Nothing here may import Tiptap: the public page uses this file too.
export type ThemeColor = "accent" | "on_accent" | "ink" | "muted" | "bg" | "surface" | "line";
// A brand colour is one of the page's own, named by its id in the palette.
export type BrandColor = `brand:${string}`;
export type Color = ThemeColor | BrandColor | `#${string}`;
export const isHex = (value: unknown): value is `#${string}` => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
export type Size = "s" | "m" | "l" | "xl" | "2xl";
export type Align = "left" | "center" | "right";
export type Mark = { type: "bold" | "italic" | "underline" | "strike" } | { type: "link"; attrs: { href: string } } | { type: "color" | "highlight"; attrs: { color: Color } };
export type Inline = { type: "text"; text: string; marks?: Mark[] } | { type: "hardBreak" };
export type Paragraph = { type: "paragraph"; attrs?: { size?: Size; align?: Align }; content?: Inline[] };
export type List = { type: "bulletList" | "orderedList"; content: { type: "listItem"; content: Paragraph[] }[] };
export type Doc = { type: "doc"; content: (Paragraph | List)[] };

export const SAFE_LINK = /^(https?:\/\/\S+|mailto:[^\s@]+@[^\s@]+)$/i;
// Shared by the page and the editor, so a list looks the same in both.
export const LIST_CLASS = { bulletList: "list-disc space-y-1 pl-5", orderedList: "list-decimal space-y-1 pl-5" } as const;
export const LINK_CLASS = "underline underline-offset-2";
// M is the theme's own size, so it needs no class.
export const sizeClass = (size?: Size) => (size && size !== "m" ? `tp-size-${size}` : undefined);

export const paragraphsOf = (doc: Doc): Paragraph[] => doc.content.flatMap((block) => (block.type === "paragraph" ? [block] : block.content.flatMap((item) => item.content)));
// The same derivation as the server, so section names and lengths agree with what it stores.
export const plainText = (doc: Doc) => paragraphsOf(doc).map((block) => (block.content || []).map((node) => (node.type === "text" ? node.text : "\n")).join("")).join("\n");

// Browsers collapse runs of spaces and line breaks; stored rich text keeps them, so collapse them on the way in.
const collapse = (text: string) => text.replace(/\s+/g, " ");
const words = (text: string, marks?: Mark[]): Inline[] => (text ? [{ type: "text", text, ...(marks ? { marks } : {}) }] : []);
const paragraph = (content: Inline[]): Paragraph => ({ type: "paragraph", ...(content.length ? { content } : {}) });

// Headings, item titles and item text were drawn literally before rich text.
export const literalDoc = (text = ""): Doc => ({ type: "doc", content: [paragraph(words(collapse(text).trim()))] });

// The Markdown subset section bodies used: paragraphs, "- " lists, **bold**, *italic* and [links](https://…).
function markdownLine(line: string): Inline[] {
  const text = collapse(line).trim(), out: Inline[] = [];
  let last = 0;
  for (const match of text.matchAll(/\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\(([^)\s]+)\)/g)) {
    out.push(...words(text.slice(last, match.index)));
    if (match[1]) out.push(...words(match[1], [{ type: "bold" }]));
    else if (match[2]) out.push(...words(match[2], [{ type: "italic" }]));
    else out.push(...words(match[3], SAFE_LINK.test(match[4]) ? [{ type: "link", attrs: { href: match[4] } }] : undefined));
    last = match.index + match[0].length;
  }
  out.push(...words(text.slice(last)));
  // Spaces also collapse across a change of style.
  let spaced = true;
  return out.flatMap((node) => {
    if (node.type !== "text") return [node];
    const kept = spaced ? node.text.trimStart() : node.text;
    if (kept) spaced = kept.endsWith(" ");
    return words(kept, node.marks);
  });
}
export function markdownDoc(text = ""): Doc {
  const blocks = text.replace(/\r\n/g, "\n").split(/\n\s*\n/).map((block) => block.trim()).filter(Boolean);
  if (!blocks.length) return { type: "doc", content: [{ type: "paragraph" }] };
  return { type: "doc", content: blocks.map((block) => {
    const lines = block.split("\n");
    if (lines.every((line) => /^[-*] /.test(line.trim()))) return { type: "bulletList", content: lines.map((line) => ({ type: "listItem", content: [paragraph(markdownLine(line.trim().slice(2)))] })) };
    return paragraph(lines.flatMap((line, index) => [...(index ? [{ type: "hardBreak" as const }] : []), ...markdownLine(line)]));
  }) };
}
