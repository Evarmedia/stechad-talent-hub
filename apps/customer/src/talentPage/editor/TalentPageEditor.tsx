import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { ExternalLink, LayoutPanelLeft, MousePointerClick, PanelRightClose } from "lucide-react";
import { Button } from "@stechad/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@stechad/ui/alert-dialog";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { useAuthContext } from "../../hooks/useAuthContext";
import { canEditTalentPage } from "../../workspace/console";
import PublicTalentPage from "../PublicTalentPage";
import { loadPage, type PageRole } from "../api";
import { tpButton } from "../themes";
import MediaLibrary from "./MediaLibrary";
import TalentPageNav from "./TalentPageNav";
import { DesignFields, SectionFields, SectionList, SettingsFields, VersionsList, type ChooseImage } from "./Panels";
import { SECTION_LABELS, draftProblem, pageApi, toPreview, type Draft, type DraftSection, type EditorState, type MediaFile } from "./model";

type Layout = "panes" | "click";
type Pick = "design" | "settings" | "versions" | string;
// Each editor keeps their own layout choice, in this browser.
function useLayout(userId: string | undefined): [Layout, (layout: Layout) => void] {
  const key = `stechad.talent-editor-layout.${userId || "anyone"}`;
  const [layout, setLayout] = useState<Layout>(() => { try { return localStorage.getItem(key) === "click" ? "click" : "panes"; } catch { return "panes"; } });
  return [layout, (next) => { setLayout(next); try { localStorage.setItem(key, next); } catch { /* private mode: keep it for this visit */ } }];
}

// The page drawn at desktop width and scaled into the space it has.
function Scaled({ children, interactive = false }: { children: ReactNode; interactive?: boolean }) {
  const outer = useRef<HTMLDivElement>(null), inner = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ scale: 1, height: 0 });
  useEffect(() => {
    const o = outer.current, i = inner.current;
    if (!o || !i || typeof ResizeObserver === "undefined") return;
    const measure = () => setSize({ scale: Math.min(1, o.clientWidth / 1280), height: i.scrollHeight });
    const observer = new ResizeObserver(measure); observer.observe(o); observer.observe(i); measure();
    return () => observer.disconnect();
  }, []);
  return <div ref={outer} className="h-full overflow-y-auto overflow-x-hidden bg-white">
    <div style={{ height: size.height ? size.height * size.scale : undefined }}>
      {/* Links in the preview never leave the editor. */}
      <div ref={inner} onClickCapture={(event) => { if ((event.target as HTMLElement).closest("a")) event.preventDefault(); }} className={interactive ? "" : "pointer-events-none select-none"} style={{ width: 1280, transform: `scale(${size.scale})`, transformOrigin: "top left" }} aria-hidden={!interactive}>{children}</div>
    </div>
  </div>;
}
const field = "block h-11 w-full rounded-[var(--tp-field-radius)] border border-[var(--tp-line)] bg-[var(--tp-bg)]";
const SignupPreview = () => <div className="space-y-4" aria-hidden><span className={`${field} flex items-center justify-center text-sm font-semibold`}>Continue with Google</span>
  <div className="grid grid-cols-2 gap-4"><span className={field} /><span className={field} /></div><span className={field} /><span className={field} />
  <span className={`${tpButton} w-full`}>Continue</span></div>;

function Editor({ organizationId, userId }: { organizationId: string; userId?: string }) {
  const [state, setState] = useState<EditorState | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [dirty, setDirty] = useState(false);
  const [media, setMedia] = useState<MediaFile[]>([]);
  const [roles, setRoles] = useState<PageRole[]>([]);
  const [picked, setPicked] = useState<Pick>("hero");
  const [layout, setLayout] = useLayout(userId);
  const [drawer, setDrawer] = useState(true);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState<"" | "save" | "publish" | "unpublish" | "restore">("");
  const [confirm, setConfirm] = useState<null | { kind: "unpublish" } | { kind: "restore"; versionId: string }>(null);
  const [library, setLibrary] = useState<null | ((id: string | null) => void)>(null);

  const accept = useCallback((next: EditorState) => { setState(next); setDraft(next.draft); setDirty(false); setConflict(false); }, []);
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
  // Picking a section, from the list or the page, brings it into view in the preview.
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => { frame.current?.querySelector(`[data-section="${picked}"]`)?.scrollIntoView?.({ block: "nearest", behavior: "smooth" }); }, [picked, layout]);
  // Leaving with unsaved changes asks first.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  if (error && !state) return <main id="workspace-main" tabIndex={-1} className="console-main"><div role="alert" className="space-y-3"><p>{error}</p><Button variant="outline" onClick={() => void load()}>Try again</Button></div></main>;
  if (!state || !draft) return <main id="workspace-main" tabIndex={-1} className="console-main"><p role="status">Loading your talent page…</p></main>;

  const edit = (next: Draft) => { setDraft(next); setDirty(true); setNotice(""); };
  const editSection = (section: DraftSection) => edit({ ...draft, sections: draft.sections.map((row) => (row.id === section.id ? section : row)) });
  const choose: ChooseImage = (apply) => setLibrary(() => apply);
  const fail = (cause: unknown, fallback: string) => {
    const code = cause && typeof cause === "object" && "code" in cause ? (cause as { code?: string }).code : undefined;
    if (code === "TALENT_PAGE_CONFLICT") setConflict(true);
    setError(getErrorMessage(cause, fallback));
  };
  const save = async (): Promise<EditorState | null> => {
    const problem = draftProblem(draft);
    if (problem) { setError(problem); return null; }
    setError("");
    try { const next = await pageApi.save(organizationId, draft, state.revision); accept(next); return next; }
    catch (cause) { fail(cause, "Could not save your changes."); return null; }
  };
  const run = async (kind: typeof busy, work: () => Promise<void>) => { setBusy(kind); try { await work(); } finally { setBusy(""); } };
  const onSave = () => run("save", async () => { if (await save()) setNotice("Draft saved. Publish to update the live page."); });
  const onPublish = () => run("publish", async () => {
    const current = dirty ? await save() : state;
    if (!current) return;
    try { accept(await pageApi.publish(organizationId, current.revision)); setNotice("Published. Your page is live."); setRoles(await loadPage(current.organization.slug).then((live) => live.roles).catch(() => roles)); }
    catch (cause) { fail(cause, "Could not publish the page."); }
  });
  const confirmed = () => {
    const action = confirm; setConfirm(null);
    if (action?.kind === "unpublish") void run("unpublish", async () => { try { accept(await pageApi.unpublish(organizationId)); setNotice("Your page is offline. People who open the link see that it isn't available."); } catch (cause) { fail(cause, "Could not take the page offline."); } });
    if (action?.kind === "restore") void run("restore", async () => { try { accept(await pageApi.restore(organizationId, action.versionId)); setPicked("hero"); setNotice("That version is now your draft. Publish it to put it live."); } catch (cause) { fail(cause, "Could not restore that version."); } });
  };

  const section = draft.sections.find((row) => row.id === picked);
  const fields = picked === "design" ? <DesignFields key={draft.accent} draft={draft} onChange={edit} media={media} choose={choose} />
    : picked === "settings" ? <SettingsFields state={state} onSaved={(next) => { setState({ ...next, draft: state.draft }); setNotice("Setting saved."); }} />
    : picked === "versions" ? <VersionsList state={state} onRestore={(versionId) => setConfirm({ kind: "restore", versionId })} />
    : section ? <SectionFields key={section.id} section={section} onChange={editSection} media={media} choose={choose} />
    : <p className="text-sm text-text-muted">Choose a section to edit it.</p>;
  const page = toPreview(state, draft, media, roles);
  const status = !state.published ? "Not published" : dirty || state.has_unpublished_changes ? "Live · changes not published" : "Live";
  const tab = (key: Pick, label: string) => <button type="button" aria-pressed={picked === key} onClick={() => { setPicked(key); setDrawer(true); }} className={`rounded-md border-0 px-3 py-1.5 text-sm ${picked === key ? "bg-primary/10 font-semibold text-primary" : "bg-transparent text-text-muted hover:bg-muted"}`}>{label}</button>;
  const preview = (interactive: boolean) => <Scaled interactive={interactive}><PublicTalentPage page={page} signup={<SignupPreview />} onPick={interactive ? (id) => { setPicked(id); setDrawer(true); } : undefined} picked={interactive ? picked : undefined} /></Scaled>;

  return <main id="workspace-main" tabIndex={-1} className="flex h-[calc(100svh-var(--workspace-header-height,86px)-1px)] min-h-[560px] flex-col">
    <header className="flex flex-wrap items-center gap-3 border-b border-border bg-background px-4 py-3">
      <div className="mr-auto min-w-0"><div className="flex flex-wrap items-center gap-3"><h1 className="text-lg font-semibold">Talent page</h1><TalentPageNav /></div>
        <p className="text-xs text-text-muted"><span className={state.published ? "text-emerald-700" : ""}>{status}</span> · /talent/{state.organization.slug}{dirty ? " · Unsaved changes" : ""}</p></div>
      <div role="group" aria-label="Editor layout" className="flex rounded-md border border-border p-0.5">
        <button type="button" aria-pressed={layout === "panes"} title="Three panes" onClick={() => setLayout("panes")} className={`flex items-center gap-1 rounded border-0 px-2 py-1 text-xs ${layout === "panes" ? "bg-muted font-semibold" : "bg-transparent text-text-muted"}`}><LayoutPanelLeft className="h-4 w-4" aria-hidden />Three panes</button>
        <button type="button" aria-pressed={layout === "click"} title="Click to edit" onClick={() => setLayout("click")} className={`flex items-center gap-1 rounded border-0 px-2 py-1 text-xs ${layout === "click" ? "bg-muted font-semibold" : "bg-transparent text-text-muted"}`}><MousePointerClick className="h-4 w-4" aria-hidden />Click to edit</button>
      </div>
      {state.published && <a className="inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-2 hover:underline" href={`/talent/${state.organization.slug}`} target="_blank" rel="noopener noreferrer">View live page<ExternalLink className="h-3.5 w-3.5" aria-hidden /><span className="sr-only"> (opens in a new tab)</span></a>}
      {state.published && <Button variant="ghost" size="sm" disabled={Boolean(busy)} onClick={() => setConfirm({ kind: "unpublish" })}>Take offline</Button>}
      <Button variant="outline" size="sm" disabled={!dirty || Boolean(busy)} onClick={() => void onSave()}>{busy === "save" ? "Saving…" : "Save draft"}</Button>
      <Button size="sm" disabled={Boolean(busy) || (state.published && !dirty && !state.has_unpublished_changes)} onClick={() => void onPublish()}>{busy === "publish" ? "Publishing…" : state.published ? "Publish changes" : "Publish"}</Button>
    </header>
    {(error || notice) && <div className={`flex items-center gap-3 border-b px-4 py-2 text-sm ${error ? "border-destructive/30 bg-destructive/5 text-destructive" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`} role={error ? "alert" : "status"}>
      <span>{error || notice}</span>{conflict && <Button size="sm" variant="outline" onClick={() => void load()}>Reload</Button>}</div>}
    <p className="p-6 text-sm text-text-muted md:hidden">The talent page editor works on a tablet or computer. <a className="text-primary underline" href={`/talent/${state.organization.slug}`}>See your page</a>.</p>
    {layout === "panes" ? <div className="hidden min-h-0 flex-1 md:grid md:grid-cols-[220px_320px_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)] lg:grid-cols-[240px_340px_minmax(0,1fr)]">
      <nav aria-label="Talent page parts" className="space-y-4 overflow-y-auto border-r border-border bg-background p-3">
        <div className="flex flex-wrap gap-1">{tab("design", "Design")}{tab("settings", "Settings")}{tab("versions", "Versions")}</div>
        <div><h2 className="mb-1 px-2 text-xs font-semibold uppercase tracking-wide text-text-muted">Sections</h2>
          <SectionList sections={draft.sections} picked={picked} pick={setPicked} onChange={(sections) => edit({ ...draft, sections })} /></div>
      </nav>
      <div className="overflow-y-auto border-r border-border bg-background p-4">{fields}</div>
      <div className="min-h-0 min-w-0 bg-muted p-4"><div ref={frame} className="h-full overflow-hidden rounded-md border border-border shadow-sm">{preview(false)}</div></div>
    </div> : <div className="relative hidden min-h-0 flex-1 md:flex">
      <div className="min-w-0 flex-1 bg-muted p-4">
        <div className="mb-2 flex flex-wrap items-center gap-1">{tab("design", "Design")}{tab("settings", "Settings")}{tab("versions", "Versions")}<span className="ml-2 text-xs text-text-muted">Click a section in the page to edit it.</span></div>
        <div ref={frame} className="h-[calc(100%-2.5rem)] overflow-hidden rounded-md border border-border shadow-sm">{preview(true)}</div>
      </div>
      {drawer && <aside aria-label={section ? `Edit ${SECTION_LABELS[section.type]}` : "Edit"} className="w-[360px] shrink-0 overflow-y-auto border-l border-border bg-background p-4">
        <div className="mb-3 flex justify-end"><button type="button" className="inline-flex items-center gap-1 rounded-md border-0 bg-transparent px-2 py-1 text-xs text-text-muted hover:bg-muted" onClick={() => setDrawer(false)}><PanelRightClose className="h-4 w-4" aria-hidden />Close panel</button></div>
        {/* Every section is also reachable here, for keyboard users and for hidden sections the preview leaves out. */}
        <details className="mb-4 rounded-md border border-border p-2"><summary className="cursor-pointer text-sm font-semibold">All sections</summary>
          <div className="mt-2"><SectionList sections={draft.sections} picked={picked} pick={setPicked} onChange={(sections) => edit({ ...draft, sections })} /></div></details>
        {fields}
      </aside>}
    </div>}
    <MediaLibrary organizationId={organizationId} files={media} onFiles={setMedia} open={Boolean(library)} onClose={() => setLibrary(null)} onPick={(file) => { library?.(file.file_id); setLibrary(null); }} />
    <AlertDialog open={Boolean(confirm)} onOpenChange={(open) => { if (!open) setConfirm(null); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{confirm?.kind === "unpublish" ? "Take your talent page offline?" : "Replace your draft with this version?"}</AlertDialogTitle>
          <AlertDialogDescription>{confirm?.kind === "unpublish" ? "People who open the link will see that the page isn't available. Your draft and versions are kept, and you can publish again any time." : "Your current draft, including unsaved changes, is replaced. The live page doesn't change until you publish."}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={confirmed}>{confirm?.kind === "unpublish" ? "Take offline" : "Restore as draft"}</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </main>;
}

// Only people who may edit it, in an organization whose plan includes it, ever reach the editor.
export default function TalentPageEditor() {
  const { activeOrganizationId, organizations, features, user } = useAuthContext();
  const role = organizations?.find((row: { organization_id: string }) => row.organization_id === activeOrganizationId)?.membership_role;
  if (!activeOrganizationId || !canEditTalentPage(features, role, user?.effective_permissions)) return <Navigate to="/workspace" replace />;
  return <Editor key={activeOrganizationId} organizationId={activeOrganizationId} userId={user?.user_id} />;
}
