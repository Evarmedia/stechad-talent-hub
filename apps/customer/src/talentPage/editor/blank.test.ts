import { expect, it } from "vitest";
import { icons } from "lucide-react";
import { elementsOf, type PageSection } from "../api";
import { ICON_NAMES, LAYOUTS, headingTags, hrefOf, shownSections, type BlankElement, type BlankRow, type Layout } from "../blank";
import { literalDoc } from "../richDoc";
import { ELEMENT_NAMES, NO_ICON, STARTERS, changeLayout, duplicate, missing, moveElement, newElement, remove, roomFor, starterRows, stepElement, toSend, wordsOf, type ElementType, type Starter } from "./blank";
import { matchesIcon } from "./iconWords";
import { LIMITS, drawnSection, newSection, type Draft, type DraftSection } from "./model";
import { duplicateSection } from "./styling";

const text = (id: string, over: object = {}) => ({ id, type: "text", text: `Words ${id}`, ...over }) as BlankElement;
const button = (id: string, to: string, over: object = {}) => ({ id, type: "button", label: "Go", target: { kind: "section", section_id: to }, ...over }) as BlankElement;
// A row from its columns' elements. Columns are named after their row: r1a, r1b…
const row = (id: string, layout: Layout, columns: BlankElement[][], over: Partial<BlankRow> = {}): BlankRow => ({ id, layout, ...over, columns: columns.map((elements, index) => ({ id: id + "abcd"[index], elements })) });
const blank = (id: string, ...rows: BlankRow[]): PageSection => ({ id, type: "blank", rows });
const about = (id: string, over: Partial<PageSection> = {}): PageSection => ({ id, type: "about", title: id, ...over });
// The elements' ids by row and column, to read a layout at a glance.
const map = (rows: BlankRow[] = []) => rows.map(({ columns }) => columns.map(({ elements }) => elements.map(({ id }) => id).join(" ")).join(" | "));
const shownIn = (sections: PageSection[], id: string) => map(shownSections(sections).find((section) => section.id === id)?.rows);

it("keeps every element, in order, when a row gets fewer columns", () => {
  const four = row("r1", "four", [[text("a")], [text("b"), text("c")], [], [text("d"), text("e")]], { gap: "large", phone: "right_first" });
  expect(map([changeLayout(four, "two")])).toEqual(["a | b c d e"]);
  expect(map([changeLayout(four, "one")])).toEqual(["a b c d e"]);
  expect(changeLayout(four, "two")).toMatchObject({ id: "r1", layout: "two", gap: "large", phone: "right_first" });
  expect(changeLayout(four, "four")).toBe(four);
  const wide = changeLayout(row("r1", "two", [[text("a")], [text("b")]]), "wide_narrow"), more = changeLayout(wide, "four");
  expect([wide.columns.map(({ id }) => id), map([wide]), map([more])]).toEqual([["r1a", "r1b"], ["a | b"], ["a | b |  | "]]);
  expect(new Set(more.columns.map(({ id }) => id)).size).toBe(4);
  for (const layout of Object.keys(LAYOUTS) as Layout[]) expect(changeLayout(four, layout).columns).toHaveLength(LAYOUTS[layout].length);
});

it("moves an element to any gap, and one step at a time across columns and rows", () => {
  const rows = [row("r1", "two", [[text("a"), text("b"), text("c")], [text("d")]]), row("r2", "one", [[text("e")]])];
  expect(map(moveElement(rows, "a", "r1a", 3))).toEqual(["b c a | d", "e"]);
  expect(map(moveElement(rows, "c", "r1a", 0))).toEqual(["c a b | d", "e"]);
  expect(map(moveElement(rows, "b", "r1b", 1))).toEqual(["a c | d b", "e"]);
  // Dropped where it already is, nothing changed and there is nothing to undo.
  for (const gap of [1, 2]) expect(moveElement(rows, "b", "r1a", gap)).toBe(rows);
  const steps = [["a", "down", "b a c | d", "e"], ["c", "up", "a c b | d", "e"], ["c", "right", "a b | d c", "e"], ["d", "left", "d a b c | ", "e"], ["c", "down", "a b | d", "c e"], ["e", "up", "a b c e | d", ""], ["d", "down", "a b c | ", "d e"]] as const;
  for (const [id, way, ...after] of steps) expect(map(stepElement(rows, id, way))).toEqual(after);
  for (const [id, way] of [["a", "up"], ["a", "left"], ["d", "right"], ["e", "down"], ["e", "left"]] as const) expect(stepElement(rows, id, way)).toBe(rows);
});

it("copies with new ids all the way down, and picks what is next after deleting", () => {
  const rows = [row("r1", "two", [[text("a"), text("b")], [text("c")]]), row("r2", "one", [[text("d")]])];
  const ids = (list: BlankRow[] = []) => list.flatMap((one) => [one.id, ...one.columns.flatMap((column) => [column.id, ...column.elements.map(({ id }) => id)])]);
  const element = duplicate(rows, "a"), whole = duplicate(rows, "r1");
  expect([map(element.rows)[0], elementsOf(element.rows)[1]]).toEqual([`a ${element.id} b | c`, { ...text("a"), id: element.id }]);
  expect([whole.rows.length, whole.rows[1].id, new Set(ids(whole.rows)).size]).toEqual([3, whole.id, ids(whole.rows).length]);
  const section = { id: "s1", type: "blank", enabled: true, name: "Our week", rows } as DraftSection, copied = duplicateSection([section], "s1").sections;
  expect(copied[1]).toMatchObject({ name: "Our week", rows: [{ layout: "two" }, { layout: "one" }] });
  expect(new Set(copied.flatMap((one) => [one.id, ...ids(one.rows)])).size).toBe(2 * (1 + ids(rows).length));
  expect(["a", "b", "c", "r1", "r2"].map((id) => remove(rows, id).id)).toEqual(["b", "a", "r1b", "r2", "r1"]);
  expect([map(remove(rows, "c").rows), remove([rows[1]], "r2")]).toEqual([["a b | ", "d"], { rows: [], id: "" }]);
});

it("leaves what isn't finished out of the page, with the rows and columns that leaves empty", () => {
  const unfinished: BlankElement[] = [
    { id: "u1", type: "heading", title: " " }, { id: "u2", type: "text", text: "" }, { id: "u3", type: "picture", image_url: null }, { id: "u4", type: "video", video_url: "https://example.com/film" }, { id: "u5", type: "icon", icon: "no-such-icon" },
    { id: "u6", type: "button", label: "Go" }, { id: "u7", type: "button", target: { kind: "url", href: "https://a.test" } }, button("u8", "gone"), { id: "u9", type: "button", label: "Go", target: { kind: "url", href: "javascript:alert(1)" } }, { id: "u10", type: "button", label: "Go", target: { kind: "email", address: "jobs@" } },
  ];
  expect(shownIn([blank("s", row("r1", "two", [[...unfinished, text("a")], unfinished]), row("r2", "one", [unfinished]))], "s")).toEqual(["a"]);
  expect(shownSections([blank("s", row("r1", "one", [unfinished])), blank("t"), about("u")]).map(({ id }) => id)).toEqual(["u"]);
  // The columns that are left share the row, and a box nobody filled goes with its column.
  const spare = (layout: Layout, columns: BlankElement[][], over = {}) => shownSections([blank("s", row("r1", layout, columns, over))])[0].rows![0];
  expect(spare("four", [[text("a")], [], [text("b")], [text("c")]])).toMatchObject({ layout: "three", columns: [{ id: "r1a" }, { id: "r1c" }, { id: "r1d" }] });
  expect(spare("wide_narrow", [[text("a")], []]).layout).toBe("one");
  expect(spare("three", [[text("a")], [text("b")], []], { phone: "right_first" })).toMatchObject({ layout: "two", phone: undefined });
  // A space alone holds a column open, but not beside something unfinished, and never a whole section.
  const space: BlankElement = { id: "x", type: "spacer", size: "l" };
  expect([map([spare("two", [[text("a")], [space]])]), map([spare("two", [[text("a")], [space, unfinished[0]]])])]).toEqual([["a | x"], ["a"]]);
  expect(shownSections([blank("s", row("r1", "one", [[space]]))])).toEqual([]);
  // A finished page comes back as it was.
  const finished = [about("a"), blank("s", row("r1", "one", [[text("b"), button("c", "a")]]))];
  expect(shownSections(finished)).toBe(finished);
});

it("shows a button only where its section is shown, also when leaving one out empties another", () => {
  const to = (id: string, target: string) => blank(id, row(`${id}r`, "one", [[button(`${id}b`, target)]]));
  expect(shownSections([to("a", "b"), to("b", "c"), to("c", "gone"), about("d")]).map(({ id }) => id)).toEqual(["d"]);
  expect(shownSections([to("a", "b"), to("b", "d"), about("d")]).map(({ id }) => id)).toEqual(["a", "b", "d"]);
  // Hidden on phones: the button goes there too, and a section left with nothing on phones is not a place to lead to.
  const quiet = about("q", { style: { phone: { hidden: true } } }), chain = shownSections([to("a", "b"), to("b", "q"), quiet, blank("c", row("cr", "one", [[text("t"), button("cb", "q")]]))]);
  expect(chain.map(({ id, style }) => [id, Boolean(style?.phone?.hidden)])).toEqual([["a", true], ["b", true], ["q", true], ["c", false]]);
  expect(elementsOf(chain[3].rows).map((element) => Boolean(element.phone_hidden))).toEqual([false, true]);
});

it("leads only to sections, web addresses and email addresses", () => {
  expect(hrefOf({ kind: "section", section_id: "about-1" })).toBe("#section-about-1");
  expect([hrefOf({ kind: "url", href: "https://a.test/x?y=1" }), hrefOf({ kind: "email", address: "jobs@kora.test" })]).toEqual(["https://a.test/x?y=1", "mailto:jobs@kora.test"]);
  for (const href of ["javascript:alert(1)", "data:text/html,x", "//a.test", "a.test", "https://", "mailto:a@b.test", ""]) expect(hrefOf({ kind: "url", href })).toBeUndefined();
  for (const address of ["jobs", "jobs@", "jobs@kora", "a b@kora.test", "a@b.test?bcc=c@d.test", "a@b.test,c@d.test"]) expect(hrefOf({ kind: "email", address })).toBeUndefined();
});

it("says why visitors don't see an element, in the words the page is edited in", () => {
  const sections = [{ id: "a", type: "about", enabled: false, title: "Our story" }, { id: "g", type: "gallery", enabled: true, title: "Life here", items: [] }, { id: "q", type: "faq", enabled: true, title: "Asked often", items: [{ title: "Q", text: "A" }], style: { phone: { hidden: true } } }, { id: "s", type: "blank", enabled: true, name: "Our week", rows: [] }] as DraftSection[];
  const shown = shownSections(sections.filter(({ enabled }) => enabled).map((section) => drawnSection(section, []))), why = (element: BlankElement) => missing(element, sections, shown, [])?.why;
  expect(["a", "g", "s", "gone", "q"].map((id) => why(button("b", id)))).toEqual(["“Our story” is hidden.", "“Life here” has nothing to show yet.", "“Our week” has nothing to show yet.", "The section it led to was deleted.", "“Asked often” is hidden on phones."]);
  expect(missing(button("b", "q"), sections, shown, [])?.phones).toBe(true);
  expect(["https://jobs", "https://"].map((href) => why({ id: "b", type: "button", label: "Go", target: { kind: "url", href } }))).toEqual([undefined, "Its web address isn't finished."]);
  expect(why({ id: "p", type: "picture", image_file_id: "f9" })).toBe("This picture isn't in your library any more.");
});

it("keeps an address someone hasn't finished in the editor, and sends the rest", () => {
  const half: BlankElement[] = [{ id: "b1", type: "button", label: "Site", color: "ink", target: { kind: "url", href: "kora" } }, { id: "b2", type: "button", label: "Mail", target: { kind: "email", address: "jobs@" } }, { id: "v", type: "video", video_url: "https://you", title: "Film" }];
  const draft = (...elements: BlankElement[]): Draft => ({ theme: "clean", accent: "#2563eb", logo_file_id: null, sections: [{ id: "a", type: "about", enabled: true, title: "A" }, { id: "s", type: "blank", enabled: true, rows: [row("r1", "one", [elements])] }] });
  const typed = draft(text("t"), ...half), sent = toSend(typed);
  expect(elementsOf(sent.sections[1].rows)).toEqual([text("t"), { id: "b1", type: "button", label: "Site", color: "ink" }, { id: "b2", type: "button", label: "Mail" }, { id: "v", type: "video", video_url: "", title: "Film" }]);
  expect(elementsOf(typed.sections[1].rows).slice(1)).toEqual(half);
  const done = draft(text("t"), button("b", "a"), { id: "e", type: "button", target: { kind: "email", address: "jobs@kora.test" } });
  expect(toSend(done)).toBe(done);
});

it("fills starters with prompts only, and nothing a visitor could read", () => {
  for (const starter of Object.keys(STARTERS) as Starter[]) {
    const rows = starterRows(starter, "signup"), elements = elementsOf(rows);
    expect(elements.length).toBeGreaterThan(1);
    expect(elements.filter((element) => wordsOf(element))).toEqual([]);
    expect(shownSections([about("signup"), blank("s", ...rows)]).map(({ id }) => id)).toEqual(["signup"]);
    for (const { layout, columns } of rows) expect(columns).toHaveLength(LAYOUTS[layout].length);
  }
  expect(newSection("blank")).toMatchObject({ type: "blank", enabled: true });
  for (const type of Object.keys(ELEMENT_NAMES) as ElementType[]) expect(newElement(type, [], "signup")).toMatchObject({ type });
  expect(newElement("icon", [], "signup")).toMatchObject({ icon: NO_ICON });
  const full = [row("r1", "one", [Array.from({ length: LIMITS.elements - 1 }, (_, index) => text(`t${index}`))])];
  expect([roomFor(full), roomFor(full, 2)]).toEqual([true, false]);
});

it("gives headings levels that skip none, whatever order they are in", () => {
  const heading = (id: string, level?: "small", title = "Words"): BlankElement => ({ id, type: "heading", title, title_rich: literalDoc(title), ...(level ? { level } : {}) }), tags = (...elements: BlankElement[]) => { const { tags, title } = headingTags([row("r1", "one", [elements])]); return [Object.values(tags).join(" "), title]; };
  expect(tags(heading("a"), heading("b", "small"), heading("c"))).toEqual(["h2 h3 h2", "a"]);
  expect(tags(heading("a", "small"), heading("b", "small"))).toEqual(["h2 h2", undefined]);
  expect(tags(heading("a", "small"), heading("b"), heading("c", "small"))).toEqual(["h2 h2 h3", "b"]);
  expect(tags(text("a"))).toEqual(["", undefined]);
});

it("offers about 60 icons that lucide has, each found by plain words", () => {
  const pascal = (name: string) => name.replace(/(^|-)(.)/g, (_, _dash, letter: string) => letter.toUpperCase());
  expect(ICON_NAMES.filter((name) => !(pascal(name) in icons))).toEqual([]);
  expect(new Set(ICON_NAMES).size).toBe(ICON_NAMES.length);
  const found = (words: string) => ICON_NAMES.filter((name) => matchesIcon(name, words));
  for (const [words, name] of [["training", "graduation-cap"], ["pay", "banknote"], ["Time", "clock"], ["safety", "hard-hat"], ["family", "baby"], ["  team ", "users"]] as const) expect(found(words)).toContain(name);
  expect(found("zzz")).toEqual([]);
});
