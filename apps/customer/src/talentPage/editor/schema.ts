import { Extension, Mark, type JSONContent } from "@tiptap/core";
import Bold from "@tiptap/extension-bold";
import Document from "@tiptap/extension-document";
import HardBreak from "@tiptap/extension-hard-break";
import Italic from "@tiptap/extension-italic";
import { BulletList, ListItem, OrderedList } from "@tiptap/extension-list";
import Paragraph from "@tiptap/extension-paragraph";
import Strike from "@tiptap/extension-strike";
import Text from "@tiptap/extension-text";
import Underline from "@tiptap/extension-underline";
import { Placeholder } from "@tiptap/extensions/placeholder";
import { Selection } from "@tiptap/extensions/selection";
import { Fragment, Slice, type Node } from "@tiptap/pm/model";
import { Plugin, type Transaction } from "@tiptap/pm/state";
import { ReplaceStep } from "@tiptap/pm/transform";
import { LINK_CLASS, LIST_CLASS, SAFE_LINK, paragraphsOf, plainText, sizeClass, type Color, type Doc, type Inline, type Mark as TextMark, type Paragraph as Block } from "../richDoc";
import { colorCss } from "../themes";

// The editor's schema is the stored contract: whatever it can't hold, typing and pasting can't produce.
const colorMark = (name: "color" | "highlight", priority: number) => Mark.create({
  name, priority,
  addAttributes: () => ({ color: { default: null, parseHTML: (element) => element.getAttribute(`data-${name}`), renderHTML: ({ color }) => ({
    [`data-${name}`]: color, style: name === "color" ? `color:${colorCss(color)}` : `background:${colorCss(color)};color:inherit`,
  }) } }),
  // Only colours copied from this editor: ones from Word or a website would fight the page's theme.
  parseHTML: () => [{ tag: `[data-${name}]` }],
  renderHTML: ({ HTMLAttributes }) => [name === "color" ? "span" : "mark", HTMLAttributes, 0],
});
const Link = Mark.create({
  name: "link", priority: 1000, inclusive: false,
  addAttributes: () => ({ href: { default: null } }),
  parseHTML: () => [{ tag: "a[href]", getAttrs: (element) => (SAFE_LINK.test(element.getAttribute("href") || "") ? null : false) }],
  renderHTML: ({ HTMLAttributes }) => ["a", { ...HTMLAttributes, class: LINK_CLASS }, 0],
});
const StyledParagraph = Paragraph.extend({
  addAttributes: () => ({
    size: { default: null, parseHTML: (element) => element.getAttribute("data-size"), renderHTML: ({ size }) => (size ? { "data-size": size, class: sizeClass(size) } : {}) },
    align: { default: null, parseHTML: (element) => element.getAttribute("data-align"), renderHTML: ({ align }) => (align ? { "data-align": align, style: `text-align:${align}` } : {}) },
  }),
});

const MAX_BLOCKS = 200, MAX_PIECES = 1000;
const tooMuch = (doc: Doc) => paragraphsOf(doc).length + doc.content.filter((block) => block.type !== "paragraph").length > MAX_BLOCKS
  || paragraphsOf(doc).reduce((total, block) => total + (block.content?.length || 0), 0) > MAX_PIECES;

// Cuts pasted content to the characters that still fit, counting a line break between paragraphs as the server does.
export function fit(slice: Slice, room: number): Slice {
  let left = room, end = -1, first = true;
  slice.content.descendants((node, at) => {
    if (end >= 0) return false;
    if (node.isTextblock) { if (!first) left -= 1; first = false; if (left < 0) end = at; }
    else if (node.isText || node.type.name === "hardBreak") { if (node.nodeSize > left) end = at + Math.max(0, left); else left -= node.nodeSize; }
    return end < 0;
  });
  return end < 0 ? slice : Slice.maxOpen(slice.content.cut(0, end));
}
// A title is one line: paragraphs, lists and line breaks become spaces, and links become plain words.
function oneLine(slice: Slice): Slice {
  const words: Node[] = [];
  slice.content.descendants((node) => {
    const { schema } = node.type;
    if (node.isTextblock && words.length) words.push(schema.text(" "));
    else if (node.type.name === "hardBreak") words.push(schema.text(" "));
    else if (node.isText) words.push(node.mark(node.marks.filter((mark) => mark.type !== schema.marks.link)));
  });
  return new Slice(Fragment.from(words), 0, 0);
}

type Limits = { limit: number; title: boolean; onNotice: (message: string) => void };
const Rules = Extension.create<Limits>({
  name: "rules",
  addProseMirrorPlugins() {
    const { limit, title, onNotice } = this.options;
    return [new Plugin({
      props: {
        transformPastedText: (text) => text.replace(/(?![\r\n])\p{Cc}/gu, " "),
        transformPasted: (pasted, view) => {
          const slice = title ? oneLine(pasted) : pasted;
          const { from, to } = view.state.selection;
          const cut = fit(slice, limit - plainText(toDoc(view.state.doc.toJSON())).length + view.state.doc.textBetween(from, to, "\n", "\n").length);
          if (cut !== slice) onNotice(`Only part of what you pasted fits. This text can have up to ${limit} characters.`);
          return cut;
        },
        // Enter in a title does nothing, rather than leaving the line break to the browser.
        handleKeyDown: (_view, event) => title && event.key === "Enter" && !event.isComposing,
      },
      filterTransaction: (transaction, state) => {
        if (!transaction.docChanged || transaction.getMeta("preventUpdate")) return true;
        const next = toDoc(transaction.doc.toJSON()), length = plainText(next).length;
        if (length > limit && length > plainText(toDoc(state.doc.toJSON())).length) { onNotice(`This text can have up to ${limit} characters.`); return false; }
        if (tooMuch(next)) { onNotice("This text has too many paragraphs or styled pieces. Shorten it or split it over two sections."); return false; }
        return true;
      },
    })];
  },
});

export const extensionsFor = ({ placeholder, ...limits }: Limits & { placeholder: string }) => [
  limits.title ? Document.extend({ content: "paragraph" }) : Document, StyledParagraph, Text, Bold, Italic, Underline, Strike, colorMark("highlight", 900), colorMark("color", 800),
  Selection, Placeholder.configure({ placeholder }), Rules.configure(limits),
  // Links and line breaks stay known to a title so pasted ones can be turned into words; nothing there creates them.
  Link, HardBreak.extend(limits.title ? { addKeyboardShortcuts: () => ({}) } : {}),
  ...(limits.title ? [] : [
    BulletList.configure({ HTMLAttributes: { class: LIST_CLASS.bulletList } }), OrderedList.configure({ HTMLAttributes: { class: LIST_CLASS.orderedList } }),
    // No nesting, so Tab is left to move between fields.
    ListItem.extend({ content: "paragraph+", addKeyboardShortcuts() { return { Enter: () => this.editor.commands.splitListItem(this.name) }; } }),
  ]),
];

// Tiptap's JSON carries nulls and list details the contract doesn't have.
const present = <T extends object>(attrs: T) => Object.fromEntries(Object.entries(attrs).filter(([, value]) => value != null)) as T;
const toMark = ({ type, attrs }: { type: string; attrs?: Record<string, unknown> }): TextMark => (type === "link" ? { type, attrs: { href: String(attrs?.href) } }
  : type === "color" || type === "highlight" ? { type, attrs: { color: attrs?.color as Color } } : { type: type as "bold" });
const toBlock = (node: JSONContent): Block => {
  const attrs = present({ size: node.attrs?.size, align: node.attrs?.align }) as Block["attrs"];
  const content = (node.content || []).map((child): Inline => (child.type === "text" ? { type: "text", text: child.text!, ...(child.marks?.length ? { marks: child.marks.map(toMark) } : {}) } : { type: "hardBreak" }));
  return { type: "paragraph", ...(Object.keys(attrs!).length ? { attrs } : {}), ...(content.length ? { content } : {}) };
};
export const toDoc = (json: JSONContent): Doc => ({ type: "doc", content: (json.content || []).map((node) => (node.type === "paragraph" ? toBlock(node)
  : { type: node.type as "bulletList", content: (node.content || []).map((item) => ({ type: "listItem", content: (item.content || []).map(toBlock) })) })) });

// Typed characters undo together; a style, a paste or a colour drag is its own step.
export function undoGroup(transaction: Transaction): string | undefined {
  if (transaction.getMeta("group")) return transaction.getMeta("group");
  return !transaction.getMeta("uiEvent") && transaction.steps.every((step) => step instanceof ReplaceStep) ? "typing" : undefined;
}
