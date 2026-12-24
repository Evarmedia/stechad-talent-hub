import { useId, useState, type DragEvent, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical, Plus, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@stechad/ui/button";
import { Input } from "@stechad/ui/input";
import { Label } from "@stechad/ui/label";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { THEMES, readableAccent, themeColors, type ThemeKey } from "../themes";
import { ContrastNote, HexField } from "./ColorPicker";
import { Help, ImageField, type ChooseImage } from "./controls";
import { ADDABLE, LIMITS, SECTION_LABELS, drawnSection, move, newSection, pageApi, type Draft, type DraftSection, type EditorState, type MediaFile } from "./model";
import { fixContrast, hardToRead, isStyled } from "./styling";

const iconButton = "inline-flex h-8 w-8 items-center justify-center rounded-md border-0 bg-transparent text-text-muted hover:bg-muted hover:text-text-main disabled:opacity-30";
const Group = ({ title, children }: { title: string; children: ReactNode }) => <section className="space-y-4"><h3 className="text-xs font-semibold uppercase tracking-wide text-text-muted">{title}</h3>{children}</section>;

export function DesignFields({ draft, onChange, media, choose, onReset }: { draft: Draft; onChange: (draft: Draft, group?: string) => void; media: MediaFile[]; choose: ChooseImage; onReset: () => void }) {
  const theme = THEMES[draft.theme];
  // A new theme or accent puts new colours behind the ones people chose, so say which sections that hurts.
  const find = (section: DraftSection) => hardToRead(section, drawnSection(section, media), theme, themeColors(theme, draft.accent));
  const problems = draft.sections.map((section) => ({ section, found: find(section) })).filter(({ found }) => found.length);
  const fix = () => onChange({ ...draft, sections: draft.sections.map((section) => fixContrast(section, find)) });
  const shown = readableAccent(draft.accent, theme.bg);
  const accentId = useId();
  return <Group title="Design">
    {problems.length > 0 && <ContrastNote onFix={problems.some(({ found }) => found.some((row) => row.fix)) ? fix : undefined}><p><span className="font-semibold">Hard to read</span> with these colours: something you coloured in {problems.map(({ section }) => section.title || SECTION_LABELS[section.type]).join(", ")}.</p></ContrastNote>}
    <fieldset><legend className="text-sm font-medium">Theme</legend>
      <div className="mt-2 grid grid-cols-1 gap-2">{(Object.keys(THEMES) as ThemeKey[]).map((key) => { const t = THEMES[key]; const on = key === draft.theme;
        return <button key={key} type="button" aria-pressed={on} onClick={() => onChange({ ...draft, theme: key })} className={`flex items-center gap-3 rounded-md border p-2 text-left text-sm ${on ? "border-primary ring-1 ring-primary" : "border-border"}`}>
          <span aria-hidden className="flex h-9 w-12 shrink-0 items-end gap-0.5 overflow-hidden rounded border p-1" style={{ background: t.bg, borderColor: t.line }}><span className="h-2 w-5 rounded-sm" style={{ background: readableAccent(draft.accent, t.bg).value }} /><span className="h-4 w-3 rounded-sm" style={{ background: t.ink, opacity: 0.7 }} /></span>
          <span className="font-medium" style={{ fontFamily: t.heading }}>{t.name}</span></button>; })}</div></fieldset>
    <div><Label htmlFor={accentId}>Accent colour</Label>
      <div className="mt-1"><HexField id={accentId} label="the accent colour" value={draft.accent} onChange={(accent, group) => onChange({ ...draft, accent }, group)} /></div>
      {shown.adjusted && <Help>Shown as {shown.value} on this theme so text stays readable.</Help>}</div>
    <ImageField label="Logo" fileId={draft.logo_file_id} media={media} choose={choose} onChange={(logo_file_id) => onChange({ ...draft, logo_file_id })} />
    {!draft.logo_file_id && <Help>Without a logo, your organization's name is shown.</Help>}
    <div><Button type="button" size="sm" variant="outline" disabled={!draft.sections.some((section) => isStyled(section))} onClick={onReset}><RotateCcw className="h-4 w-4" aria-hidden />Reset styles to theme</Button>
      <Help>Takes every section back to how the theme draws it. Words and pictures stay.</Help></div>
  </Group>;
}

export function SectionList({ sections, picked, pick, onChange }: { sections: DraftSection[]; picked: string; pick: (id: string) => void; onChange: (sections: DraftSection[]) => void }) {
  const [adding, setAdding] = useState(false);
  // The row being dragged and the gap it would land in, counted from the top.
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const over = (event: DragEvent<HTMLLIElement>, index: number) => {
    if (!drag) return;
    event.preventDefault();
    const row = event.currentTarget.getBoundingClientRect(), to = index + (event.clientY > row.top + row.height / 2 ? 1 : 0);
    if (to !== drag.to) setDrag({ ...drag, to });
  };
  const drop = (event: DragEvent) => { if (!drag) return; event.preventDefault(); onChange(move(sections, drag.from, drag.to > drag.from ? drag.to - 1 : drag.to)); setDrag(null); };
  const lands = (gap: number) => drag?.to === gap && gap !== drag.from && gap !== drag.from + 1;
  const fixed = (section: DraftSection) => section.type === "hero" || section.type === "signup";
  return <div className="space-y-2">
    <ul className="space-y-1" onDrop={drop}>{sections.map((section, index) => <li key={section.id} draggable onDragStart={(event) => { event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("application/x-talent-section", section.id); setDrag({ from: index, to: index }); }} onDragOver={(event) => over(event, index)} onDragEnd={() => setDrag(null)}
      className={`group/row relative flex items-center gap-1 rounded-md pr-1 ${picked === section.id ? "bg-primary/10" : "hover:bg-muted"} ${drag?.from === index ? "opacity-50" : ""} ${lands(index) ? "before:absolute before:inset-x-0 before:-top-[3px] before:h-0.5 before:bg-primary" : ""} ${index === sections.length - 1 && lands(index + 1) ? "after:absolute after:inset-x-0 after:-bottom-[3px] after:h-0.5 after:bg-primary" : ""}`}>
      <GripVertical className="absolute left-0 h-4 w-3 cursor-grab text-text-muted opacity-0 group-hover/row:opacity-100" aria-hidden />
      <button type="button" aria-current={picked === section.id ? "true" : undefined} onClick={() => pick(section.id)} className={`min-w-0 flex-1 truncate border-0 bg-transparent py-2 pl-3 pr-1 text-left text-sm ${section.enabled ? "" : "text-text-muted line-through"}`}>{section.title || SECTION_LABELS[section.type]}{section.title !== SECTION_LABELS[section.type] && <span className="block text-xs font-normal text-text-muted no-underline">{SECTION_LABELS[section.type]}</span>}</button>
      {/* Controls show on the picked row, and on hover or keyboard focus, so titles keep their room. */}
      <span className={`items-center ${picked === section.id ? "flex" : "hidden group-hover/row:flex group-focus-within/row:flex"}`}>
      <button type="button" className={iconButton} aria-label={`Move ${section.title} up`} disabled={index === 0} onClick={() => onChange(move(sections, index, index - 1))}><ArrowUp className="h-4 w-4" aria-hidden /></button>
      <button type="button" className={iconButton} aria-label={`Move ${section.title} down`} disabled={index === sections.length - 1} onClick={() => onChange(move(sections, index, index + 1))}><ArrowDown className="h-4 w-4" aria-hidden /></button>
      {section.type !== "signup" && <button type="button" className={iconButton} aria-label={`${section.enabled ? "Hide" : "Show"} ${section.title}`} aria-pressed={!section.enabled} onClick={() => onChange(sections.map((row) => (row.id === section.id ? { ...row, enabled: !row.enabled } : row)))}>{section.enabled ? <Eye className="h-4 w-4" aria-hidden /> : <EyeOff className="h-4 w-4" aria-hidden />}</button>}
      {!fixed(section) && <button type="button" className={iconButton} aria-label={`Delete ${section.title}`} onClick={() => onChange(sections.filter((row) => row.id !== section.id))}><Trash2 className="h-4 w-4" aria-hidden /></button>}
    </span>
    </li>)}</ul>
    {sections.length < LIMITS.sections && (adding
      ? <div className="grid grid-cols-2 gap-1 rounded-md border border-border p-2" role="group" aria-label="Choose a section to add">{ADDABLE.map((type) => <Button key={type} type="button" size="sm" variant="ghost" className="justify-start" onClick={() => { const section = newSection(type); const at = sections.findIndex((row) => row.type === "signup"); onChange([...sections.slice(0, at), section, ...sections.slice(at)]); pick(section.id); setAdding(false); }}>{SECTION_LABELS[type]}</Button>)}
        <Button type="button" size="sm" variant="ghost" className="col-span-2" onClick={() => setAdding(false)}>Cancel</Button></div>
      : <Button type="button" size="sm" variant="outline" className="w-full" onClick={() => setAdding(true)}><Plus className="mr-1 h-4 w-4" aria-hidden />Add section</Button>)}
  </div>;
}

// Settings save on their own, straight away: they are not part of the draft.
export function SettingsFields({ state, onSaved }: { state: EditorState; onSaved: (state: EditorState) => void }) {
  const [slug, setSlug] = useState(state.organization.slug);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async (values: Parameters<typeof pageApi.settings>[1]) => {
    setBusy(true); setError("");
    try { onSaved(await pageApi.settings(state.organization.organization_id, values)); }
    catch (cause) { setError(getErrorMessage(cause, "Could not save the setting.")); }
    finally { setBusy(false); }
  };
  const toggle = (key: "approval_required" | "hide_from_search", label: string, help: string) => <div className="flex items-start gap-3">
    <input id={`setting-${key}`} type="checkbox" className="mt-0.5 h-5 w-5 accent-primary" checked={state.settings[key]} disabled={busy} onChange={(event) => void save({ [key]: event.target.checked })} />
    <div><label htmlFor={`setting-${key}`} className="text-sm font-medium">{label}</label><Help>{help}</Help></div></div>;
  return <Group title="Settings">
    {toggle("approval_required", "Approve people before they join", "On: people who join wait in Sign-ups until someone approves them. Off: they join your talent pool straight away; anyone already waiting still needs a decision.")}
    {toggle("hide_from_search", "Hide from search engines", "People with the link can still open the page.")}
    <form noValidate onSubmit={(event) => { event.preventDefault(); if (slug !== state.organization.slug) void save({ slug }); }}>
      <Label htmlFor="page-address">Page address</Label>
      <div className="mt-1 flex items-center gap-2"><span className="text-sm text-text-muted">/talent/</span><Input id="page-address" value={slug} onChange={(event) => { setError(""); setSlug(event.target.value.toLowerCase()); }} /></div>
      <Help>Changing it breaks links you've already shared. It's also your organization's web address in STECHAD.</Help>
      {slug !== state.organization.slug && <Button type="submit" size="sm" className="mt-2" disabled={busy}>Change address</Button>}
    </form>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </Group>;
}

export function VersionsList({ state, onRestore }: { state: EditorState; onRestore: (versionId: string) => void }) {
  const when = (value: string) => new Date(value).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  return <Group title="Published versions">
    {state.versions.length ? <ul className="space-y-2">{state.versions.map((version, index) => <li key={version.version_id} className="rounded-md border border-border p-3 text-sm">
      <p className="font-medium">{when(version.published_at)}{index === 0 && state.published ? <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-800">Live</span> : null}</p>
      {version.published_by && <p className="text-xs text-text-muted">By {version.published_by}</p>}
      <Button type="button" size="sm" variant="outline" className="mt-2" onClick={() => onRestore(version.version_id)}>Restore as draft</Button>
    </li>)}</ul> : <p className="text-sm text-text-muted">Nothing published yet. The last 10 published versions are kept here.</p>}
    <Help>Restoring replaces your draft. The live page changes only when you publish.</Help>
  </Group>;
}
