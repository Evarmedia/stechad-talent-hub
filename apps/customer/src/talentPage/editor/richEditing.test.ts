import { Editor } from "@tiptap/core";
import { expect, it, vi } from "vitest";
import { literalDoc, markdownDoc, plainText, type Doc } from "../richDoc";
import { historyReducer } from "./history";
import { linkFrom, readText, writeText, type Draft } from "./model";
import { extensionsFor, toDoc } from "./schema";

const make = (title: boolean, content: Doc, limit = 100) => {
  const onNotice = vi.fn();
  const editor = new Editor({ element: document.createElement("div"), extensions: extensionsFor({ title, limit, placeholder: "", onNotice }), content });
  const paste = (html: string) => { editor.commands.selectAll(); editor.view.pasteHTML(html, new Event("paste") as ClipboardEvent); return toDoc(editor.getJSON()); };
  return { editor, onNotice, paste };
};

it("converts Markdown bodies the way they were drawn, and drops links that aren't web or email", () => {
  expect(markdownDoc("Hi **you**  and *me*\n[ok](https://a.test) [bad](javascript:x)\n\n- one\n- two")).toEqual({ type: "doc", content: [
    { type: "paragraph", content: [{ type: "text", text: "Hi " }, { type: "text", text: "you", marks: [{ type: "bold" }] }, { type: "text", text: " and " }, { type: "text", text: "me", marks: [{ type: "italic" }] },
      { type: "hardBreak" }, { type: "text", text: "ok", marks: [{ type: "link", attrs: { href: "https://a.test" } }] }, { type: "text", text: " " }, { type: "text", text: "bad" }] },
    { type: "bulletList", content: ["one", "two"].map((text) => ({ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text }] }] })) },
  ] });
});

it("reads old item text literally, and writing one text leaves the rest of the draft alone", () => {
  const draft = { theme: "clean", accent: "#2563eb", logo_file_id: null, sections: [{ id: "why-1", type: "why", enabled: true, title: "Why", items: [{ title: "A", text: "**not** bold" }, { title: "B", text: "" }] }] } as Draft;
  expect(readText(draft, "why-1.0.text")).toMatchObject({ doc: literalDoc("**not** bold"), title: false, limit: 600, label: "reason 1 text" });
  const next = writeText(draft, "why-1.1.title", literalDoc("New name"));
  expect(next.sections[0].items).toEqual([draft.sections[0].items![0], { title: "New name", title_rich: literalDoc("New name"), text: "" }]);
  expect(draft.sections[0].items![1].title).toBe("B");
});

it("derives plain text as the server does: paragraphs, list items and line breaks on their own lines", () => {
  expect(plainText(markdownDoc("a\nb\n\n- one\n- two"))).toBe("a\nb\none\ntwo");
});

it("keeps what it stores the same through the editor, so opening a text changes nothing", () => {
  const doc = markdownDoc("Hi **you**\nthere\n\n- [one](https://a.test)");
  expect(toDoc(make(false, doc).editor.getJSON())).toEqual(doc);
});

it("reduces pasted content to what a body allows", () => {
  const doc = make(false, literalDoc("x")).paste('<h1 style="color:red">Big <i>news</i></h1><p class="MsoNormal"><b style="font-weight:normal">plain</b> <a href="javascript:x">bad</a> <a href="https://ok.test">ok</a></p><ul><li>one<ul><li>nested</li></ul></li></ul><img src="x">');
  const text = JSON.stringify(doc);
  expect(plainText(doc)).toBe("Big news\nplain bad ok\none\nnested");
  expect(text).not.toMatch(/javascript|"color"|heading|image|null/);
  expect(text.match(/"bold"/)).toBeNull();
  expect(doc.content.filter((block) => block.type === "bulletList").every((list) => list.type === "bulletList" && list.content.every((item) => item.content.every((row) => row.type === "paragraph")))).toBe(true);
});

it("makes a pasted title one line without links", () => {
  expect(make(true, literalDoc("x")).paste('<p>One <a href="https://ok.test">link</a></p><ul><li>two<br>three</li></ul>')).toEqual(literalDoc("One link two three"));
});

it("cuts a paste to what fits and says so, and stops typing at the limit", () => {
  const { editor, onNotice, paste } = make(false, literalDoc("x"), 10);
  expect(plainText(paste("<p>12345</p><p>6789abc</p>"))).toBe("12345\n6789");
  expect(onNotice).toHaveBeenCalledWith("Only part of what you pasted fits. This text can have up to 10 characters.");
  editor.view.dispatch(editor.state.tr.insertText("z", 1));
  expect(plainText(toDoc(editor.getJSON()))).toBe("12345\n6789");
  expect(onNotice).toHaveBeenLastCalledWith("This text can have up to 10 characters.");
});

it("completes typed links and refuses unsafe ones", () => {
  expect(linkFrom("example.com/jobs")).toBe("https://example.com/jobs");
  expect(linkFrom("me@example.com")).toBe("mailto:me@example.com");
  expect(linkFrom("http://a.test")).toBe("http://a.test");
  for (const bad of ["javascript:alert(1)", "data:text/html,x", "just words", ""]) expect(linkFrom(bad)).toBeNull();
});

it("groups quick changes of one kind, starts again after a pause, and keeps typing done during a save", () => {
  const start = { past: [], present: "a", future: [], saved: "a", started: 0, last: 0 };
  const edit = (state: Parameters<typeof historyReducer<string>>[0], text: string, at: number, group?: string) => historyReducer(state, { type: "edit", change: () => text, group, at });
  let state = edit(edit(start, "ab", 1000, "t"), "abc", 1300, "t");
  expect(state.past).toEqual(["a"]);
  state = edit(state, "abcd", 3000, "t");
  expect(state.past).toEqual(["a", "abc"]);
  state = historyReducer(edit(state, "abcde", 5000), { type: "saved", sent: "abcd", stored: "ABCD" });
  expect(state).toMatchObject({ present: "abcde", saved: "ABCD" });
  expect(historyReducer(state, { type: "undo" })).toMatchObject({ present: "abcd", future: ["abcde"] });
  expect(historyReducer(state, { type: "reset", draft: "z" })).toMatchObject({ past: [], present: "z", saved: "z" });
});
