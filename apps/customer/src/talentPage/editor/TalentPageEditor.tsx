import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { ExternalLink, History, Monitor, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, Palette, Redo2, Settings, Smartphone, Undo2 } from "lucide-react";
import { Button } from "@stechad/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@stechad/ui/alert-dialog";
import { ToggleGroup, ToggleGroupItem } from "@stechad/ui/toggle-group";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { useAuthContext } from "../../hooks/useAuthContext";
import { canEditTalentPage } from "../../workspace/console";
import PublicTalentPage from "../PublicTalentPage";
import { loadPage, type PageRole } from "../api";
import { shownSections, type BlankElement } from "../blank";
import type { PageEditing, Part } from "../pageContext";
import { play } from "../reveal";
import { pageLook, tpButton, tpGhost, type BrandEntry, type Colors, type Motion } from "../themes";
import BlankPanel, { Outline } from "./BlankPanel";
import { Around, Picker } from "./BlankTools";
import MediaLibrary from "./MediaLibrary";
import PhoneFrame from "./PhoneFrame";
import RichEditor, { type StartAt } from "./RichEditor";
import TalentPageNav from "./TalentPageNav";
import { DesignFields, SectionList, SettingsFields, VersionsList } from "./Panels";
import SectionPanel, { type PanelGroup } from "./SectionPanel";
import { missing, spotOf, toSend } from "./blank";
import { ProblemNote, type ChooseImage } from "./controls";
import { groupAt, useDraftHistory } from "./history";
import { PaletteContext } from "./palette";
import { useBlank } from "./useBlank";
import { brandUses, duplicateSection, keepColors, newBrandColor, partsOf, pasteStyles, put, removeBrandColor, resetStyles, textPlace } from "./styling";
import { LIMITS, SECTION_LABELS, brandRef, draftProblem, drawnSection, imageUse, lostImage, pageApi, readText, sectionProblems, toPreview, writeText, type Draft, type DraftSection, type EditorState, type MediaFile } from "./model";

// What the options panel shows: one of the three page-wide parts, or a section by its id.
type Pick = "design" | "settings" | "versions" | string;
const PARTS = [["design", "Design", Palette], ["settings", "Settings", Settings], ["versions", "Versions", History]] as const;
// The page drawn at desktop width and scaled into the space it has.
function Scaled({ children }: { children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null), inner = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ scale: 1, height: 0 });
  useLayoutEffect(() => {
    const o = outer.current, i = inner.current;
    if (!o || !i || typeof ResizeObserver === "undefined") return;
    const measure = () => setSize({ scale: Math.min(1, o.clientWidth / 1280), height: i.scrollHeight });
    const observer = new ResizeObserver(measure); observer.observe(o); observer.observe(i); measure();
    return () => observer.disconnect();
  }, []);
  return <div ref={outer} data-pane tabIndex={-1} className="talent-canvas h-full overflow-y-auto overflow-x-hidden bg-white focus:outline-none">
    <div style={{ height: size.height ? size.height * size.scale : undefined }}>
      <div ref={inner} style={{ width: 1280, transform: `scale(${size.scale})`, transformOrigin: "top left", "--ui": 1 / size.scale } as CSSProperties}>{children}</div>
    </div>
  </div>;
}
const field = "block h-11 w-full rounded-[var(--tp-field-radius)] border border-[var(--tp-line)] bg-[var(--tp-bg)]";
const SignupPreview = () => <div className="space-y-4" aria-hidden><span className={`${tpGhost} w-full`}>Continue with Google</span>
  <div className="grid grid-cols-2 gap-4"><span className={field} /><span className={field} /></div><span className={field} /><span className={field} />
  <span className={`${tpButton} w-full`}>Continue</span></div>;

const CONFIRM = {
  unpublish: ["Take your talent page offline?", "People who open the link will see that the page isn't available. Your draft and versions are kept, and you can publish again any time.", "Take offline"],
  restore: ["Replace your draft with this version?", "Your current draft, including unsaved changes, is replaced. The live page doesn't change until you publish.", "Restore as draft"],
  reset: ["Reset the page's styles to the theme?", "Fonts, text size, corners, backgrounds, colours, alignment, animations, phone options and every other style go back to how the theme draws them. Words, links, bold, italic, pictures, button wording and your brand colours stay. You can undo this.", "Reset styles to theme"],
} as const;
const short = (text: string) => (text.length > 40 ? `${text.slice(0, 39).trimEnd()}…` : text);
// Where a brand colour is used, for the question asked before it goes.
function UsesOf({ draft, entry }: { draft: Draft; entry: BrandEntry }) {
  const uses = brandUses(draft, entry), shown = uses.slice(0, uses.length > 6 ? 5 : 6);
  return <><span className="block">It's used in:</span>{shown.map(({ section, parts }, index) => <span key={index} className="block pl-3">• <span className="font-medium text-text-main">{short(section)}</span>: {parts.join(", ")}</span>)}
    {uses.length > shown.length && <span className="block pl-3">• and {uses.length - shown.length} more sections</span>}
    <span className="mt-2 block">Those places keep the colour as {entry.color}, and stop changing together. You can undo this.</span></>;
}
const iconButton = "inline-flex h-9 w-9 items-center justify-center rounded-md border-0 bg-transparent text-text-muted hover:bg-muted hover:text-text-main focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-30";
const boxed = "min-h-10 rounded-md border border-input bg-background px-3 py-2 text-sm";

function Editor({ organizationId }: { organizationId: string }) {
  const [state, setState] = useState<EditorState | null>(null);
  const { draft, dirty, canUndo, canRedo, edit: change, undo, redo, reset, saved } = useDraftHistory<Draft>();
  const [media, setMedia] = useState<MediaFile[]>([]);
  const [roles, setRoles] = useState<PageRole[]>([]);
  const [picked, setPicked] = useState<Pick>("hero");
  // What is picked inside a blank section: a row, column or element, by its id.
  const [inside, setInside] = useState("");
  // The text being edited on the page, by its key, and where in it the person clicked.
  const [editing, setEditing] = useState<{ key: string; startAt: StartAt } | null>(null);
  // The open group of options. When it belongs to an element, that element is marked on the page.
  const [group, setGroup] = useState<PanelGroup | "">("content");
  const [copied, setCopied] = useState<{ section: DraftSection; colors: Colors } | null>(null);
  // Picking in the list brings the section into view; clicking in the page leaves the page where it is.
  const [reveal, setReveal] = useState<{ id: Pick; jump?: boolean } | null>(null);
  // The field the options scroll to: the one clicked on the page, or the one that keeps the page from being saved.
  const [seek, setSeek] = useState<{ at: string } | null>(null);
  const [tried, setTried] = useState(false);
  // The phone preview is a window of its own, with its own document.
  const [device, setDevice] = useState<"desktop" | "phone">("desktop");
  const [phone, setPhone] = useState<Document | null>(null);
  // On narrower windows the page gets the room first; both sides open from their edge.
  const [listOpen, setListOpen] = useState(() => window.innerWidth >= 1100);
  const [panelOpen, setPanelOpen] = useState(() => window.innerWidth >= 1024);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState<"" | "save" | "publish" | "unpublish" | "restore">("");
  const [confirm, setConfirm] = useState<null | { kind: "unpublish" | "reset" } | { kind: "restore"; versionId: string } | { kind: "brand"; entry: BrandEntry }>(null);
  // The button that asked goes with its colour, so focus moves on to the one that adds colours.
  const colorGone = useRef(false);
  const [library, setLibrary] = useState<null | ((id: string | null) => void)>(null);

  const accept = useCallback((next: EditorState) => { setState(next); reset(next.draft); setEditing(null); setConflict(false); }, [reset]);
  const load = useCallback(async () => {
    setError(""); setConflict(false);
    try {
      const [page, files] = await Promise.all([pageApi.load(organizationId), pageApi.media(organizationId)]);
      accept(page); setMedia(files);
      // Open roles come from the live page; a page never published has none to show yet.
      setRoles(page.published ? await loadPage(page.organization.slug).then((live) => live.roles).catch(() => []) : []);
    } catch (cause) { setError(getErrorMessage(cause, "Could not load your talent page.")); }
  }, [organizationId, accept]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { document.title = "Talent page | STECHAD"; }, []);
  const frame = useRef<HTMLDivElement>(null);
  const inPage = useCallback((selector: string) => [...(phone ?? frame.current)?.querySelectorAll(selector) ?? []], [phone]);
  useEffect(() => { inPage(`[data-section="${reveal?.id}"]`).forEach((row) => row.scrollIntoView?.({ block: "nearest", behavior: reveal?.jump || matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })); }, [reveal, inPage]);
  // The panel starts at its top for a new section, shows the group just opened, and follows the text edited on the page.
  const panel = useRef<HTMLElement>(null);
  useEffect(() => { if (group === "content") panel.current?.scrollTo?.({ top: 0 }); else panel.current?.querySelector(`[data-group="${group}"]`)?.scrollIntoView?.({ block: "nearest" }); }, [group, picked, inside]);
  useEffect(() => { if (editing) setSeek({ at: editing.key }); }, [editing]);
  useEffect(() => { if (seek) panel.current?.querySelector(`[data-field="${seek.at}"]`)?.scrollIntoView?.({ block: "nearest" }); }, [seek]);
  // An undo, or its own press, can take away the option the keyboard is on. Its group takes the focus then, or the panel's title.
  const held = useRef<{ option: Element; group: Element | null } | null>(null);
  useEffect(() => {
    if (!held.current || held.current.option.isConnected) return;
    const near = held.current.group?.isConnected ? held.current.group.querySelector("button") : panel.current?.querySelector<HTMLElement>("[data-panel-title]");
    held.current = null;
    if (document.activeElement === document.body) near?.focus();
  });
  // One history for the whole draft. Address and hex fields keep the browser's own undo while they're typed in.
  const modal = Boolean(confirm || library);
  useEffect(() => {
    const act = (event: Event, back: boolean) => { event.preventDefault(); event.stopPropagation(); setNotice(""); if (back) undo(); else redo(); };
    const plainField = (event: Event) => (event.target as Element).matches?.("textarea, select, input:not([type=checkbox], [type=radio], [type=color], [data-draft-text])");
    const onKey = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (modal || !(event.ctrlKey || event.metaKey) || event.altKey || !["z", "y"].includes(key) || plainField(event)) return;
      act(event, key === "z" && !event.shiftKey);
    };
    const onInput = (event: InputEvent) => { if (!modal && !plainField(event) && ["historyUndo", "historyRedo"].includes(event.inputType)) act(event, event.inputType === "historyUndo"); };
    const windows = phone ? [document, phone] : [document];
    windows.forEach((page) => { page.addEventListener("keydown", onKey, true); page.addEventListener("beforeinput", onInput, true); });
    return () => windows.forEach((page) => { page.removeEventListener("keydown", onKey, true); page.removeEventListener("beforeinput", onInput, true); });
  }, [modal, undo, redo, phone]);
  // Leaving with unsaved changes asks first.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const edit = (next: Draft | ((draft: Draft) => Draft), group?: string) => { change(next, group); setNotice(""); };
  const choose: ChooseImage = (apply) => setLibrary(() => apply);
  const open = (id: string, inside: string, panel = true) => { setPicked(id); setInside(inside); setGroup("content"); if (panel) setPanelOpen(true); };
  // A text of a new element is edited from its end, wherever that is on screen.
  const write = (key: string) => setEditing({ key, startAt: { from: { left: -1, top: -1 }, to: { left: -1, top: -1 } } });
  const blank = useBlank({ draft, edit, open, write, choose, panel, inPage });

  if (error && !state) return <main id="workspace-main" tabIndex={-1} className="console-main"><div role="alert" className="space-y-3"><p>{error}</p><Button variant="outline" onClick={() => void load()}>Try again</Button></div></main>;
  if (!state || !draft) return <main id="workspace-main" tabIndex={-1} className="console-main"><p role="status">Loading your talent page…</p></main>;

  const editSection = (section: DraftSection, undoGroup?: string) => edit((current) => (current.sections.includes(section) ? current : { ...current, sections: current.sections.map((row) => (row.id === section.id ? section : row)) }), groupAt(undoGroup, section.id));
  const codeOf = (cause: unknown) => (cause && typeof cause === "object" && "code" in cause ? (cause as { code?: string }).code : undefined);
  const fail = (cause: unknown, fallback: string) => {
    if (codeOf(cause) === "TALENT_PAGE_CONFLICT") setConflict(true);
    setError(getErrorMessage(cause, fallback));
  };
  // Says what keeps the page from being saved, and opens the options at it.
  const point = ({ message, section, group, at, ...inner }: NonNullable<ReturnType<typeof draftProblem> | ReturnType<typeof lostImage>>) => {
    setError(message);
    if (section) show(section);
    if ("inside" in inner) setInside(inner.inside);
    if (group) setGroup(group);
    if (at) setSeek({ at });
  };
  const save = async (): Promise<EditorState | null> => {
    const problem = draftProblem(draft);
    if (problem) { setTried(true); point(problem); return null; }
    setError("");
    try { const sent = toSend(draft), next = await pageApi.save(organizationId, sent, state.revision); setState(next); saved(sent, next.draft); setConflict(false); setTried(false); return next; }
    catch (cause) {
      const files = codeOf(cause) === "TALENT_PAGE_MEDIA_UNKNOWN" && await pageApi.media(organizationId).catch(() => null), lost = files && lostImage(draft, files);
      if (files) setMedia(files);
      if (lost) point(lost); else fail(cause, "Could not save your changes.");
      return null;
    }
  };
  const run = async (kind: typeof busy, work: () => Promise<void>) => { setBusy(kind); try { await work(); } finally { setBusy(""); } };
  // Half an address can't be saved. It stays in the editor, which keeps saying there are unsaved changes.
  const unfinished = toSend(draft) === draft ? "" : ", except for an address that isn't finished";
  const onSave = () => run("save", async () => { if (await save()) setNotice(`Draft saved${unfinished}. Publish to update the live page.`); });
  const onPublish = () => run("publish", async () => {
    const current = dirty ? await save() : state;
    if (!current) return;
    try { setState(await pageApi.publish(organizationId, current.revision)); setNotice(`Published${unfinished}. Your page is live.`); setRoles(await loadPage(current.organization.slug).then((live) => live.roles).catch(() => roles)); }
    catch (cause) { fail(cause, "Could not publish the page."); }
  });
  const show = (id: Pick) => { open(id, ""); setReveal({ id }); };
  // An animation plays once in the preview when someone chooses it. It never plays while they edit.
  const animate = (motion: Motion | undefined, sections: DraftSection[]) => sections.forEach(({ id }) => inPage(`[data-section="${id}"] > [data-content]`).forEach((content) => play(content, motion ?? "none")));
  const confirmed = () => {
    const action = confirm; setConfirm(null);
    if (action?.kind === "unpublish") void run("unpublish", async () => { try { setState(await pageApi.unpublish(organizationId)); setNotice("Your page is offline. People who open the link see that it isn't available."); } catch (cause) { fail(cause, "Could not take the page offline."); } });
    if (action?.kind === "reset") edit((current) => put({ ...current, sections: current.sections.map((row) => resetStyles(row)) }, "page_style", undefined)!);
    if (action?.kind === "brand") { colorGone.current = true; edit((current) => removeBrandColor(current, action.entry)); }
    if (action?.kind === "restore") void run("restore", async () => { try { accept(await pageApi.restore(organizationId, action.versionId)); show("hero"); setNotice("That version is now your draft. Publish it to put it live."); } catch (cause) { fail(cause, "Could not restore that version."); } });
  };

  const { theme, colors } = pageLook(draft), palette = draft.palette ?? [];
  const addColor = (color: string, group: string) => { const entry = newBrandColor(palette, color); edit((current) => ({ ...current, palette: [...(current.palette ?? []), entry] }), group); return brandRef(entry); };
  const textEditor = (key: string, place: "page" | "panel", className?: string) => {
    const text = readText(draft, key);
    if (!text) return null;
    return <RichEditor key={`${place}.${key}`} value={text.doc} title={text.title} limit={text.limit} label={place === "page" ? `${text.label}, on the page` : text.label} placeholder={text.hint}
      className={place === "page" ? className : `${boxed} ${text.title ? "" : `space-y-2 ${key.endsWith(".body") ? "min-h-28" : "min-h-16"}`} focus:ring-2 focus:ring-ring focus:ring-offset-2`} colors={colors}
      ground={textPlace(drawnSection(draft.sections.find((row) => row.id === key.split(".")[0])!, media), key, theme, colors)}
      onChange={(doc, group) => edit((current) => writeText(current, key, doc), groupAt(group, key))}
      startAt={place === "page" ? editing?.startAt : undefined} onDone={place === "page" ? () => setEditing(null) : undefined} />;
  };
  const onSectionClick = (id: string, event: MouseEvent<HTMLElement>) => {
    // The toolbar and its popovers are drawn elsewhere, but React bubbles their clicks here too.
    if (!event.currentTarget.contains(event.target as Element)) return;
    event.preventDefault();
    // The editor's own buttons in a blank section say themselves what they pick.
    if ((event.target as Element).closest("[data-tools]")) return;
    if (picked !== id) setPicked(id);
    const text = (event.target as Element).closest("[data-text]"), within = (event.target as Element).closest("[data-inside]")?.getAttribute("data-inside") ?? "";
    setInside(within);
    if (within && !text) { open(id, within); return; }
    // Beside the texts, a click picks the picture, button, cards or form under it, or else the section itself.
    if (!text) {
      const part = (event.target as Element).closest("[data-part]"), item = part?.getAttribute("data-item");
      setGroup(part?.getAttribute("data-part") as PanelGroup ?? "background"); setPanelOpen(true);
      if (item) setSeek({ at: `${id}.${item}.title` });
      return;
    }
    setGroup("content");
    const key = text.getAttribute("data-text")!;
    if (editing?.key === key) return;
    // Words already selected by dragging or double-clicking stay selected once the text is live.
    const selection = text.ownerDocument.getSelection(), rects = selection && !selection.isCollapsed && text.contains(selection.anchorNode) && text.contains(selection.focusNode) ? selection.getRangeAt(0).getClientRects() : [];
    const first = rects[0], last = rects[rects.length - 1], click = { left: event.clientX, top: event.clientY };
    setEditing({ key, startAt: first ? { from: { left: first.left, top: first.top + first.height / 2 }, to: { left: last.right, top: last.top + last.height / 2 } } : { from: click, to: click } });
  };
  const section = draft.sections.find((row) => row.id === picked), page = toPreview(state, draft, media, roles), shown = shownSections(page.content.sections);
  // Undo can take away what was picked; then its section is.
  const spot = spotOf(section?.rows, inside), missingOf = (element: BlankElement) => missing(element, draft.sections, shown, media);
  const pageEditing: PageEditing = { picked, inside: spot && inside, frame: (part, drawn) => <Around blank={blank} part={part} missing={({ id }) => missingOf(spotOf(draft.sections.find((row) => row.id === part.section.id)?.rows, id)!.element!)}>{drawn}</Around>, part: section ? partsOf(section.type).find((part) => part === group) : undefined, typing: Boolean(editing), onSectionClick, live: (key, className) => (editing?.key === key ? textEditor(key, "page", className) : null), hint: (key) => readText(draft, key)?.hint ?? "" };
  const problems = { found: section ? sectionProblems(section) : [], tried };

  const textField = (key: string) => <div data-field={key} className="panel-field">{textEditor(key, "panel")}<ProblemNote at={key} problems={problems} /></div>;
  const duplicate = (id: string) => { const next = duplicateSection(draft.sections, id); edit({ ...draft, sections: next.sections }); show(next.id); };
  const fields = picked === "design" ? <DesignFields draft={draft} onChange={edit} onPlay={(motion) => animate(motion, draft.sections.filter(({ style }) => !style?.animation))} media={media} choose={choose} onReset={() => setConfirm({ kind: "reset" })} onRemoveColor={(entry) => { if (brandUses(draft, entry).length) setConfirm({ kind: "brand", entry }); else edit(removeBrandColor(draft, entry)); }} />
    : picked === "settings" ? <SettingsFields state={state} onSaved={(next) => { setState({ ...next, draft: state.draft }); setNotice("Setting saved."); }} />
    : picked === "versions" ? <VersionsList state={state} onRestore={(versionId) => setConfirm({ kind: "restore", versionId })} />
    : section && spot ? <BlankPanel blank={blank} spot={spot} section={section} drawn={drawnSection(section, media)} theme={theme} colors={colors} media={media} choose={choose} onChange={editSection} sections={draft.sections} shown={shown} missing={missingOf} text={textField} group={group} onGroup={setGroup} onPhone={device === "phone"} />
    : section ? <SectionPanel key={section.id} section={section} drawn={drawnSection(section, media)} theme={theme} colors={colors} onChange={editSection} media={media} choose={choose} problems={problems} text={textField}
        content={section.type === "blank" ? <Outline blank={blank} section={section} missing={missingOf} onChange={editSection} /> : undefined}
        group={group} onGroup={setGroup} onPhone={device === "phone"} onPlay={(motion) => { setReveal({ id: section.id }); animate(motion ?? draft.page_style?.animation, [section]); }} copied={Boolean(copied)} onCopy={() => { setCopied({ section, colors }); setNotice("Style copied. Pick another section, open its actions and choose Paste style."); }} onPaste={() => editSection(keepColors(pasteStyles(section, copied!.section), colors, copied!.colors))}
        onDuplicate={draft.sections.length < LIMITS.sections ? () => duplicate(section.id) : undefined} />
    : <p className="text-sm text-text-muted">Choose a section to edit it.</p>;
  // Links in the preview never leave the editor.
  const preview = <div onClickCapture={(event) => { if ((event.target as HTMLElement).closest("a")) event.preventDefault(); }}><PublicTalentPage page={page} signup={<SignupPreview />} edit={pageEditing} /></div>;
  const asked = confirm?.kind === "brand" ? [`Remove ${short(confirm.entry.name.trim() || "this colour")}?`, <UsesOf draft={draft} entry={confirm.entry} />, "Remove colour"] as const : CONFIRM[confirm?.kind ?? "reset"];
  const upToDate = state.published && !dirty && !state.has_unpublished_changes;
  const status = !state.published ? "Not published" : dirty || state.has_unpublished_changes ? "Live · changes not published" : "Live";
  const parts = PARTS.map(([key, label, Icon]) => <button key={key} type="button" aria-pressed={picked === key} aria-label={listOpen ? undefined : label} title={listOpen ? undefined : label} onClick={() => show(key)}
    className={listOpen ? `flex w-full items-center gap-2 rounded-md border-0 px-2 py-2 text-left text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${picked === key ? "bg-primary/10 font-semibold text-primary" : "bg-transparent text-text-main hover:bg-muted"}` : `${iconButton} ${picked === key ? "bg-primary/10 text-primary" : ""}`}><Icon className="h-4 w-4 shrink-0" aria-hidden />{listOpen && label}</button>);

  return <PaletteContext.Provider value={{ palette, add: addColor }}><main id="workspace-main" tabIndex={-1} className="flex flex-col md:h-[calc(100svh-var(--workspace-header-height,86px)-1px)] md:min-h-[560px]">
    <header className="flex flex-wrap items-center gap-3 border-b border-border bg-background px-4 py-3">
      <div className="mr-auto min-w-0"><div className="flex flex-wrap items-center gap-3"><h1 className="text-lg font-semibold">Talent page</h1><TalentPageNav /></div>
        <p className="text-xs text-text-muted"><span className={state.published ? "text-emerald-700" : ""}>{status}</span> · /talent/{state.organization.slug}{dirty ? " · Unsaved changes" : ""}</p></div>
      <ToggleGroup type="single" aria-label="Preview" className="hidden rounded-md border border-border p-0.5 md:flex" value={device} onValueChange={(next) => { if (next) { setDevice(next as typeof device); setReveal({ id: picked, jump: true }); } }}>
        {([["desktop", "Desktop", Monitor], ["phone", "Phone", Smartphone]] as const).map(([value, label, Icon]) => <ToggleGroupItem key={value} value={value} aria-label={label} title={label} className="h-8 border-0 bg-transparent px-2.5 text-text-muted hover:bg-muted hover:text-text-main data-[state=on]:bg-primary/10 data-[state=on]:text-primary"><Icon className="h-4 w-4" aria-hidden /></ToggleGroupItem>)}
      </ToggleGroup>
      {/* Undo works on the text being edited too, so pressing it keeps the caret there. */}
      <div role="group" aria-label="History" data-text-tools className="hidden md:flex" onMouseDown={(event) => event.preventDefault()}>
        <button type="button" className={iconButton} aria-label="Undo" title="Undo (Ctrl+Z)" aria-keyshortcuts="Control+Z Meta+Z" disabled={!canUndo} onClick={() => { setNotice(""); undo(); }}><Undo2 className="h-4 w-4" aria-hidden /></button>
        <button type="button" className={iconButton} aria-label="Redo" title="Redo (Ctrl+Shift+Z)" aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z" disabled={!canRedo} onClick={() => { setNotice(""); redo(); }}><Redo2 className="h-4 w-4" aria-hidden /></button>
      </div>
      {state.published && <a className="inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-2 hover:underline" href={`/talent/${state.organization.slug}`} target="_blank" rel="noopener noreferrer">View live page<ExternalLink className="h-3.5 w-3.5" aria-hidden /><span className="sr-only"> (opens in a new tab)</span></a>}
      {state.published && <Button variant="ghost" size="sm" disabled={Boolean(busy)} onClick={() => setConfirm({ kind: "unpublish" })}>Take offline</Button>}
      {/* Phones can't edit, so Save and Publish show there only when there is something to save or publish. */}
      <Button variant="outline" size="sm" className={dirty ? "" : "hidden md:inline-flex"} disabled={!dirty || Boolean(busy)} onClick={() => void onSave()}>{busy === "save" ? "Saving…" : "Save draft"}</Button>
      <Button size="sm" className={upToDate ? "hidden md:inline-flex" : ""} disabled={Boolean(busy) || upToDate} onClick={() => void onPublish()}>{busy === "publish" ? "Publishing…" : state.published ? "Publish changes" : "Publish"}</Button>
    </header>
    {(error || notice) && <div className={`flex items-center gap-3 border-b px-4 py-2 text-sm ${error ? "border-destructive/30 bg-destructive/5 text-destructive" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`} role={error ? "alert" : "status"}>
      <span>{error || notice}</span>{conflict && <Button size="sm" variant="outline" onClick={() => void load()}>Reload</Button>}</div>}
    <p className="p-6 text-sm text-text-muted md:hidden">To edit your page, open it on a tablet or computer. Sign-ups and Share work here.</p>
    <div className="hidden min-h-0 flex-1 md:flex">
      <nav aria-label="Talent page parts" className={`shrink-0 overflow-y-auto border-r border-border bg-background ${listOpen ? "w-60 space-y-4 p-3" : "flex w-12 flex-col items-center gap-1 py-3"}`}>
        <button type="button" className={`${iconButton} ${listOpen ? "float-right -mt-1" : ""}`} aria-label={listOpen ? "Collapse the section list" : "Show the section list"} aria-expanded={listOpen} title={listOpen ? "Collapse" : "Sections"} onClick={() => setListOpen(!listOpen)}>{listOpen ? <PanelLeftClose className="h-4 w-4" aria-hidden /> : <PanelLeftOpen className="h-4 w-4" aria-hidden />}</button>
        {listOpen ? <><div><h2 className="mb-1 px-2 text-xs font-semibold uppercase tracking-wide text-text-muted">Page</h2>{parts}</div>
          <div><h2 className="mb-1 px-2 text-xs font-semibold uppercase tracking-wide text-text-muted">Sections</h2>
            <SectionList sections={draft.sections} shown={shown} picked={picked} pick={show} onChange={(sections) => edit({ ...draft, sections })}
              onAdd={(added) => { const at = draft.sections.findIndex(({ type }) => type === "signup"); edit({ ...draft, sections: [...draft.sections.slice(0, at), added, ...draft.sections.slice(at)] }); show(added.id); if (added.type === "blank") blank.startSection(added); }} /></div></> : parts}
      </nav>
      <div className="min-w-0 flex-1 bg-muted p-3 lg:p-4"><div ref={frame} className={`h-full ${device === "phone" ? "" : "overflow-hidden rounded-md border border-border shadow-sm"}`}>
        {device === "phone" ? <PhoneFrame onPage={setPhone}>{preview}</PhoneFrame> : <Scaled>{preview}</Scaled>}</div></div>
      <aside ref={panel} onFocus={({ target }) => { held.current = target.matches(":focus-visible") ? { option: target, group: target.closest("[data-group]") } : null; }} aria-label={section ? `Edit ${SECTION_LABELS[section.type]}` : "Options"} className={`shrink-0 overflow-y-auto border-l border-border bg-background ${panelOpen ? "w-[300px] p-4 lg:w-[340px]" : "flex w-12 justify-center py-3"}`}>
        <button type="button" className={`${iconButton} ${panelOpen ? "float-right -mr-1 -mt-2" : ""}`} aria-label={panelOpen ? "Collapse the options" : "Show the options"} aria-expanded={panelOpen} title={panelOpen ? "Collapse" : "Options"} onClick={() => setPanelOpen(!panelOpen)}>{panelOpen ? <PanelRightClose className="h-4 w-4" aria-hidden /> : <PanelRightOpen className="h-4 w-4" aria-hidden />}</button>
        {panelOpen && fields}
      </aside>
    </div>
    <p className="sr-only" aria-live="polite">{blank.said}</p>
    <Picker blank={blank} />
    <MediaLibrary organizationId={organizationId} files={media} onFiles={setMedia} open={Boolean(library)} onClose={() => setLibrary(null)} whereUsed={(fileId) => imageUse(draft, fileId)} onPick={(file) => { library?.(file.file_id); setLibrary(null); }} />
    <AlertDialog open={Boolean(confirm)} onOpenChange={(open) => { if (!open) setConfirm(null); }}>
      <AlertDialogContent onCloseAutoFocus={(event) => { if (!colorGone.current) return; colorGone.current = false; event.preventDefault(); panel.current?.querySelector<HTMLElement>("[data-add-color]")?.focus(); }}>
        <AlertDialogHeader>
          <AlertDialogTitle>{asked[0]}</AlertDialogTitle>
          <AlertDialogDescription>{asked[1]}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={confirmed}>{asked[2]}</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </main></PaletteContext.Provider>;
}

// Only people who may edit it, in an organization whose plan includes it, ever reach the editor.
export default function TalentPageEditor() {
  const { activeOrganizationId, organizations, features, user } = useAuthContext();
  const role = organizations?.find((row: { organization_id: string }) => row.organization_id === activeOrganizationId)?.membership_role;
  if (!activeOrganizationId || !canEditTalentPage(features, role, user?.effective_permissions)) return <Navigate to="/workspace" replace />;
  return <Editor key={activeOrganizationId} organizationId={activeOrganizationId} />;
}
