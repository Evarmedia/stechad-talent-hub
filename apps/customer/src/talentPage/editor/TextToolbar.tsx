import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useEditorState, type ChainedCommands, type Editor } from "@tiptap/react";
import { AlignCenter, AlignLeft, AlignRight, Baseline, Bold, Highlighter, Italic, Link2, List, ListOrdered, Minus, Plus, RotateCcw, Strikethrough, Underline } from "lucide-react";
import { Button } from "@stechad/ui/button";
import { Input } from "@stechad/ui/input";
import { Label } from "@stechad/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@stechad/ui/popover";
import type { Align, Color, Size } from "../richDoc";
import { colorHex, type Colors } from "../themes";
import ColorPicker from "./ColorPicker";
import { frameOf, onScreen } from "./frame";
import { linkFrom } from "./model";

const SIZES: Size[] = ["s", "m", "l", "xl", "2xl"];
const tool = (on = false) => `inline-flex h-8 min-w-8 items-center justify-center rounded-md border-0 px-1.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary disabled:opacity-30 ${on ? "bg-primary/10 text-primary" : "bg-transparent text-text-main hover:bg-muted"}`;
const Divider = () => <span aria-hidden className="mx-0.5 h-5 w-px bg-border" />;

// Whether any part of the text has a size, alignment or colour of its own.
function isStyled(editor: Editor) {
  let found = false;
  editor.state.doc.descendants((node) => { found ||= Boolean(node.attrs.size || node.attrs.align || node.marks.some((mark) => mark.type.name === "color" || mark.type.name === "highlight")); return !found; });
  return found;
}

function LinkTool({ editor, href, disabled, offset, focusText }: { editor: Editor; href?: string; disabled: boolean; offset: () => number; focusText: () => void }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const [gap, setGap] = useState(4);
  const apply = (link: string | null) => {
    const chain = editor.chain().extendMarkRange("link");
    if (link) chain.setMark("link", { href: link }).run(); else chain.unsetMark("link").run();
    focusText(); setOpen(false);
  };
  return <Popover open={open} onOpenChange={(next) => { if (next) { setTyped(href || ""); setError(""); setGap(offset()); } setOpen(next); }}>
    <PopoverTrigger asChild><button type="button" className={tool(Boolean(href))} aria-label="Link" title={disabled ? "Select words to link" : "Link"} disabled={disabled}><Link2 className="h-4 w-4" aria-hidden /></button></PopoverTrigger>
    <PopoverContent data-text-tools sideOffset={gap} aria-label="Link" className="w-72 p-3" onCloseAutoFocus={(event) => { event.preventDefault(); focusText(); }}>
      <form noValidate className="space-y-2" onSubmit={(event) => { event.preventDefault(); event.stopPropagation(); const link = linkFrom(typed); if (link) apply(link); else setError("Enter a web address or an email address"); }}>
        <Label htmlFor="text-link">Web or email address</Label>
        <Input id="text-link" className="h-9" value={typed} placeholder="https://" aria-invalid={Boolean(error)} aria-describedby={error ? "text-link-error" : undefined} onChange={(event) => { setTyped(event.target.value); setError(""); }} />
        {error && <p id="text-link-error" role="alert" className="text-xs text-destructive">{error}</p>}
        <div className="flex gap-2"><Button type="submit" size="sm">{href ? "Change link" : "Add link"}</Button>{href && <Button type="button" size="sm" variant="ghost" onClick={() => apply(null)}>Remove link</Button>}</div>
      </form>
    </PopoverContent>
  </Popover>;
}

// The room the toolbar has: the part of the window that scrolls the text, or all of the space around the phone.
const paneOf = (dom: Element) => frameOf(dom)?.closest("[data-room]") ?? dom.closest("[data-pane]") ?? document.documentElement;
// Floats above the text being edited. It is drawn over the window rather than inside the scaled page, so it keeps
// its size, and it is placed from on-screen rectangles, which already include the page's scale.
function useFloating(editor: Editor) {
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const place = () => {
      const box = bar.current;
      if (!box || editor.isDestroyed) return;
      const { dom } = editor.view, text = onScreen(dom, dom.getBoundingClientRect()), pane = paneOf(dom).getBoundingClientRect();
      const { from, to } = editor.state.selection, start = onScreen(dom, editor.view.coordsAtPos(from)), end = onScreen(dom, editor.view.coordsAtPos(to, -1));
      const { offsetWidth: width, offsetHeight: height } = box;
      let top = Math.max(text.top - height - 12, pane.top + 8);
      // Never over the words being styled.
      if (top < end.bottom + 4 && top + height > start.top - 4) top = Math.min(end.bottom + 12, window.innerHeight - height - 8);
      box.style.top = `${top}px`;
      // Beside the options panel rather than over it, when the page is wide enough.
      const left = Math.max(pane.left + 8, Math.min(text.left, pane.right - width - 8));
      box.style.left = `${Math.max(8, Math.min(left, window.innerWidth - width - 8))}px`;
      box.style.visibility = text.bottom < pane.top || text.top > pane.bottom ? "hidden" : "visible";
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(editor.view.dom); if (bar.current) observer.observe(bar.current);
    observer.observe(paneOf(editor.view.dom));
    editor.on("transaction", place);
    // The phone preview scrolls in a window of its own.
    const page = editor.view.dom.ownerDocument;
    window.addEventListener("scroll", place, true); window.addEventListener("resize", place); page.addEventListener("scroll", place, true);
    return () => { observer.disconnect(); editor.off("transaction", place); window.removeEventListener("scroll", place, true); window.removeEventListener("resize", place); page.removeEventListener("scroll", place, true); };
  }, [editor]);
  return bar;
}

export default function TextToolbar({ editor, label, title, notice, colors, ground }: {
  editor: Editor; label: string; title: boolean; notice: string; colors: Colors;
  // What is behind the text on the page, and the colour it has when nobody chose one.
  ground: { behind: string[]; text: string };
}) {
  const bar = useFloating(editor);
  const [gap, setGap] = useState<number>();
  const now = useEditorState({ editor, selector: ({ editor: e }) => ({
    bold: e.isActive("bold"), italic: e.isActive("italic"), underline: e.isActive("underline"), strike: e.isActive("strike"), bullet: e.isActive("bulletList"), ordered: e.isActive("orderedList"),
    href: e.getAttributes("link").href as string | undefined, color: e.getAttributes("color").color as Color | undefined, highlight: e.getAttributes("highlight").color as Color | undefined,
    size: (e.getAttributes("paragraph").size || "m") as Size, align: e.getAttributes("paragraph").align as Align | undefined, selected: !e.state.selection.empty, styled: isStyled(e),
  }) });
  // Popovers open below the words being styled, so the change can be seen as it is made.
  const offset = () => Math.max(4, onScreen(editor.view.dom, editor.view.coordsAtPos(editor.state.selection.to, -1)).bottom + 10 - bar.current!.getBoundingClientRect().bottom);
  const focusText = () => { if (!editor.isDestroyed) editor.view.focus(); };
  // With nothing selected, a style goes on the whole paragraph the caret is in, so a click always shows something.
  const style = (apply: (chain: ChainedCommands) => ChainedCommands, group?: string) => {
    const { from, to, empty, $from } = editor.state.selection;
    const whole = empty && $from.parent.content.size > 0;
    let chain = editor.chain();
    if (whole) chain = chain.setTextSelection({ from: $from.start(), to: $from.end() });
    chain = apply(chain);
    if (whole) chain = chain.setTextSelection({ from, to });
    if (group) chain = chain.setMeta("group", group);
    chain.run();
  };
  const mark = (name: "bold" | "italic" | "underline" | "strike", text: string, icon: ReactNode) => <button type="button" className={tool(now[name])} aria-label={text} title={text} aria-pressed={now[name]} onClick={() => style((chain) => (now[name] ? chain.unsetMark(name) : chain.setMark(name)))}>{icon}</button>;
  const step = (by: 1 | -1) => { const size = SIZES[SIZES.indexOf(now.size) + by]; editor.chain().updateAttributes("paragraph", { size: size === "m" ? null : size }).run(); };
  const align = (value: Align, text: string, icon: ReactNode) => <button type="button" className={tool(now.align === value)} aria-label={text} title={text} aria-pressed={now.align === value} onClick={() => editor.chain().updateAttributes("paragraph", { align: now.align === value ? null : value }).run()}>{icon}</button>;
  const color = (name: "color" | "highlight", text: string, icon: ReactNode, against: string[]) => <ColorPicker label={text} value={now[name]} colors={colors} against={against} offset={gap} onClosed={focusText}
    onChange={(value, group) => style((chain) => (value ? chain.setMark(name, { color: value }) : chain.unsetMark(name)), group)}
    trigger={<button type="button" className={`${tool()} flex-col`} aria-label={text} title={text} onClick={() => setGap(offset())}>{icon}<span aria-hidden className="h-[3px] w-4 rounded-sm" style={{ background: now[name] ? colorHex(now[name]!, colors) : "transparent" }} /></button>} />;
  const hex = (value: Color | undefined, otherwise: string[]) => (value ? [colorHex(value, colors)] : otherwise);
  // The whole text, not only the selection: words, links, bold and italic stay.
  const reset = () => {
    const { from, to } = editor.state.selection;
    editor.chain().selectAll().unsetMark("color").unsetMark("highlight").updateAttributes("paragraph", { size: null, align: null }).setTextSelection({ from, to }).run();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Popovers are portalled out of the bar but still bubble here through React.
    if (!bar.current?.contains(event.target as HTMLElement)) return;
    if (event.key === "Escape") { event.preventDefault(); focusText(); return; }
    const buttons = [...bar.current.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")], at = buttons.indexOf(event.target as HTMLButtonElement);
    const next = event.key === "ArrowRight" ? at + 1 : event.key === "ArrowLeft" ? at - 1 : event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : null;
    if (next === null) return;
    event.preventDefault(); buttons[(next + buttons.length) % buttons.length].focus();
  };
  return createPortal(<div ref={bar} data-text-tools role="toolbar" aria-label={`Style ${label}`} onKeyDown={onKeyDown} style={{ position: "fixed", top: 0, left: 0, visibility: "hidden" }}
    // Clicking a tool keeps the caret and the selection where they are.
    onMouseDown={(event) => { if (bar.current?.contains(event.target as HTMLElement)) event.preventDefault(); }} className="z-40 max-w-[calc(100vw-16px)] rounded-lg border border-border bg-background p-1 shadow-lg">
    <div className="flex flex-wrap items-center gap-0.5">
      {mark("bold", "Bold", <Bold className="h-4 w-4" aria-hidden />)}{mark("italic", "Italic", <Italic className="h-4 w-4" aria-hidden />)}{mark("underline", "Underline", <Underline className="h-4 w-4" aria-hidden />)}{mark("strike", "Strikethrough", <Strikethrough className="h-4 w-4" aria-hidden />)}
      {!title && <LinkTool editor={editor} href={now.href} disabled={!now.href && !now.selected} offset={offset} focusText={focusText} />}
      <Divider />
      {color("color", "Text colour", <Baseline className="h-4 w-4" aria-hidden />, hex(now.highlight, ground.behind))}{color("highlight", "Highlight", <Highlighter className="h-4 w-4" aria-hidden />, hex(now.color, [ground.text]))}
      <Divider />
      <button type="button" className={tool()} aria-label="Smaller text" title="Smaller text" disabled={now.size === "s"} onClick={() => step(-1)}><Minus className="h-4 w-4" aria-hidden /></button>
      <span role="status" className="w-8 text-center text-xs font-semibold tabular-nums"><span className="sr-only">Text size </span>{now.size.toUpperCase()}</span>
      <button type="button" className={tool()} aria-label="Bigger text" title="Bigger text" disabled={now.size === "2xl"} onClick={() => step(1)}><Plus className="h-4 w-4" aria-hidden /></button>
      <Divider />
      {align("left", "Align left", <AlignLeft className="h-4 w-4" aria-hidden />)}{align("center", "Align centre", <AlignCenter className="h-4 w-4" aria-hidden />)}{align("right", "Align right", <AlignRight className="h-4 w-4" aria-hidden />)}
      {!title && <><Divider />
        <button type="button" className={tool(now.bullet)} aria-label="Bulleted list" title="Bulleted list" aria-pressed={now.bullet} onClick={() => editor.chain().toggleBulletList().run()}><List className="h-4 w-4" aria-hidden /></button>
        <button type="button" className={tool(now.ordered)} aria-label="Numbered list" title="Numbered list" aria-pressed={now.ordered} onClick={() => editor.chain().toggleOrderedList().run()}><ListOrdered className="h-4 w-4" aria-hidden /></button></>}
      <Divider />
      <button type="button" className={tool()} aria-label="Reset styles to theme" title="Reset styles to theme" disabled={!now.styled} onClick={reset}><RotateCcw className="h-4 w-4" aria-hidden /></button>
    </div>
    {notice && <p role="status" className="max-w-md px-2 pb-1 pt-1.5 text-xs text-destructive">{notice}</p>}
  </div>, document.body);
}
