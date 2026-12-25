import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import { TextSelection } from "@tiptap/pm/state";
import type { Doc } from "../richDoc";
import type { Colors } from "../themes";
import { frameOf } from "./frame";
import TextToolbar from "./TextToolbar";
import { extensionsFor, toDoc, undoGroup } from "./schema";
import "./editor.css";

export type Point = { left: number; top: number };
// Where a person clicked, or the ends of what they had already selected, on screen.
export type StartAt = { from: Point; to: Point };
export type RichEditorProps = {
  value: Doc; onChange: (doc: Doc, group?: string) => void; title: boolean; limit: number; label: string; placeholder: string; className?: string;
  colors: Colors; ground: { behind: string[]; text: string };
  // On the page: focus the clicked spot straight away, and hand the text back when the person moves on.
  startAt?: StartAt; onDone?: () => void;
};

// One text being edited, on the page or in the panel, with its floating toolbar. `value` is the draft's text:
// changes made elsewhere (undo, the same text's other field) are drawn in without being reported back.
export default function RichEditor({ value, onChange, title, limit, label, placeholder, className, colors, ground, startAt, onDone }: RichEditorProps) {
  const [open, setOpen] = useState(Boolean(startAt));
  const [notice, setNotice] = useState("");
  const [extensions] = useState(() => extensionsFor({ title, limit, placeholder, onNotice: setNotice }));
  const [editorProps] = useState(() => ({ attributes: { role: "textbox", "aria-label": label, "aria-multiline": String(!title), "aria-keyshortcuts": "Alt+F10", class: className || "" } }));
  const editor = useEditor({
    extensions, editorProps, content: value,
    onUpdate: ({ editor: current, transaction }) => { if (!transaction.getMeta("paste")) setNotice(""); onChange(toDoc(current.getJSON()), undoGroup(transaction)); },
    onFocus: () => setOpen(true),
  });

  // As part of the draw, not after it: a letter typed in between would be overwritten by the older text.
  useLayoutEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const { state } = editor, next = state.schema.nodeFromJSON(value);
    if (next.eq(state.doc)) return;
    // The caret goes to the end of what changed; a selection stays, so undoing a style keeps the words selected.
    const changed = state.doc.content.findDiffEnd(next.content)?.b ?? next.content.size, { empty, anchor, head } = state.selection;
    const at = (position: number) => transaction.doc.resolve(Math.min(position, transaction.doc.content.size));
    const transaction = state.tr.replaceWith(0, state.doc.content.size, next.content).setMeta("preventUpdate", true);
    editor.view.dispatch(transaction.setSelection(TextSelection.between(at(empty ? changed : anchor), at(empty ? changed : head))));
  }, [editor, value]);

  const start = useRef(startAt);
  useEffect(() => {
    if (!editor || !start.current) return;
    const spot = (point: Point) => editor.view.posAtCoords(point)?.pos ?? editor.state.doc.content.size;
    const { doc, tr } = editor.state;
    editor.view.dispatch(tr.setSelection(TextSelection.between(doc.resolve(spot(start.current.from)), doc.resolve(spot(start.current.to)))));
    editor.view.focus();
    start.current = undefined;
  }, [editor]);

  // Moving on, by pointer or keyboard, closes the toolbar. Its own popovers and undo count as staying.
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!open || !editor) return;
    const leave = (event: Event) => {
      const target = event.target as Element;
      // Pressing in the phone preview also reaches the window around it, as a press on its iframe.
      if (editor.isDestroyed || editor.view.dom.contains(target) || target === frameOf(editor.view.dom) || target.closest?.("[data-text-tools]") || target.matches?.("[data-pane]")) return;
      setOpen(false); setNotice(""); done.current?.();
    };
    const windows = new Set([document, editor.view.dom.ownerDocument]);
    windows.forEach((page) => { page.addEventListener("pointerdown", leave); page.addEventListener("focusin", leave); });
    return () => windows.forEach((page) => { page.removeEventListener("pointerdown", leave); page.removeEventListener("focusin", leave); });
  }, [open, editor]);

  return <>
    <EditorContent editor={editor} className="rich-field" onKeyDown={(event) => {
      if (event.key === "Escape") { event.preventDefault(); const pane = editor?.view.dom.closest<HTMLElement>("[data-pane]"); if (pane) pane.focus(); else editor?.view.dom.blur(); setOpen(false); onDone?.(); }
      if (event.key === "F10" && event.altKey) { event.preventDefault(); setOpen(true); requestAnimationFrame(() => document.querySelector<HTMLElement>("[role=toolbar][data-text-tools] button")?.focus()); }
    }} />
    {open && editor && <TextToolbar editor={editor} label={label} title={title} notice={notice} colors={colors} ground={ground} />}
  </>;
}
