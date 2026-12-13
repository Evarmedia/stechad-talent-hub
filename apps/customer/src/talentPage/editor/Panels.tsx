import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { Button } from "@stechad/ui/button";
import { Input } from "@stechad/ui/input";
import { Label } from "@stechad/ui/label";
import { Textarea } from "@stechad/ui/textarea";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { THEMES, readableAccent, type ThemeKey } from "../themes";
import { ADDABLE, LIMITS, SECTION_LABELS, move, newSection, pageApi, type Draft, type DraftItem, type DraftSection, type EditorState, type MediaFile } from "./model";

export type ChooseImage = (apply: (fileId: string | null) => void) => void;
const iconButton = "inline-flex h-8 w-8 items-center justify-center rounded-md border-0 bg-transparent text-text-muted hover:bg-muted hover:text-text-main disabled:opacity-30";
const Help = ({ children }: { children: ReactNode }) => <p className="mt-1 text-xs text-text-muted">{children}</p>;
const Group = ({ title, children }: { title: string; children: ReactNode }) => <section className="space-y-4"><h3 className="text-xs font-semibold uppercase tracking-wide text-text-muted">{title}</h3>{children}</section>;

function ImageField({ label, fileId, media, choose, onChange }: { label: string; fileId?: string | null; media: MediaFile[]; choose: ChooseImage; onChange: (id: string | null) => void }) {
  const url = fileId ? media.find((file) => file.file_id === fileId)?.url : null;
  return <div><Label>{label}</Label>
    <div className="mt-1 flex items-center gap-3 rounded-md border border-border p-2">
      {url ? <img src={url} alt="" className="h-12 w-16 rounded object-cover" /> : <span className="flex h-12 w-16 items-center justify-center rounded bg-muted text-xs text-text-muted">None</span>}
      <Button type="button" size="sm" variant="outline" onClick={() => choose(onChange)}>{fileId ? "Change" : "Choose"}</Button>
      {fileId && <Button type="button" size="sm" variant="ghost" onClick={() => onChange(null)}>Remove</Button>}
    </div></div>;
}

function ItemsField({ section, onChange }: { section: DraftSection; onChange: (items: DraftItem[]) => void }) {
  const items = section.items || [];
  const set = (index: number, value: Partial<DraftItem>) => onChange(items.map((item, n) => (n === index ? { ...item, ...value } : item)));
  const noun = section.type === "faq" ? "question" : section.type === "how" ? "step" : "reason";
  return <div className="space-y-3">
    {items.map((item, index) => <fieldset key={index} className="space-y-2 rounded-md border border-border p-3">
      <div className="flex items-center justify-between"><legend className="text-sm font-medium capitalize">{noun} {index + 1}</legend>
        <span className="flex">
          <button type="button" className={iconButton} aria-label={`Move ${noun} ${index + 1} up`} disabled={index === 0} onClick={() => onChange(move(items, index, index - 1))}><ArrowUp className="h-4 w-4" aria-hidden /></button>
          <button type="button" className={iconButton} aria-label={`Move ${noun} ${index + 1} down`} disabled={index === items.length - 1} onClick={() => onChange(move(items, index, index + 1))}><ArrowDown className="h-4 w-4" aria-hidden /></button>
          <button type="button" className={iconButton} aria-label={`Remove ${noun} ${index + 1}`} disabled={items.length === 1} onClick={() => onChange(items.filter((_, n) => n !== index))}><Trash2 className="h-4 w-4" aria-hidden /></button>
        </span></div>
      <Input aria-label={`${noun} ${index + 1} title`} maxLength={LIMITS.itemTitle} value={item.title} onChange={(event) => set(index, { title: event.target.value })} />
      <Textarea aria-label={`${noun} ${index + 1} text`} rows={2} maxLength={LIMITS.itemText} value={item.text} onChange={(event) => set(index, { text: event.target.value })} />
    </fieldset>)}
    {items.length < LIMITS.items && <Button type="button" size="sm" variant="outline" onClick={() => onChange([...items, { title: "", text: "" }])}><Plus className="mr-1 h-4 w-4" aria-hidden />Add {noun}</Button>}
  </div>;
}

export function SectionFields({ section, onChange, media, choose }: { section: DraftSection; onChange: (section: DraftSection) => void; media: MediaFile[]; choose: ChooseImage }) {
  const set = (value: Partial<DraftSection>) => onChange({ ...section, ...value });
  return <Group title={SECTION_LABELS[section.type]}>
    <div><Label htmlFor="section-title">Heading</Label><Input id="section-title" maxLength={LIMITS.title} value={section.title} onChange={(event) => set({ title: event.target.value })} /></div>
    {section.body !== undefined && <div><Label htmlFor="section-body">Text</Label><Textarea id="section-body" rows={section.type === "about" ? 8 : 5} maxLength={LIMITS.body} value={section.body} onChange={(event) => set({ body: event.target.value })} />
      <Help>Use **bold**, *italic*, [link text](https://…) and lines starting with "- " for a list.</Help></div>}
    {section.items && <ItemsField section={section} onChange={(items) => set({ items })} />}
    {section.image_file_id !== undefined && <ImageField label="Image" fileId={section.image_file_id} media={media} choose={choose} onChange={(image_file_id) => set({ image_file_id })} />}
    {section.type === "text_image" && <fieldset><legend className="text-sm font-medium">Image side</legend><div className="mt-1 flex gap-4 text-sm">{(["left", "right"] as const).map((side) => <label key={side} className="flex items-center gap-2"><input type="radio" name="image-side" checked={(section.image_side || "right") === side} onChange={() => set({ image_side: side })} />{side === "left" ? "Left" : "Right"}</label>)}</div></fieldset>}
    {section.type === "roles" && <Help>Lists your open jobs marked "Show on your public talent page and job board", newest first.</Help>}
    {section.type === "signup" && <Help>The sign-up form itself is fixed: name, email, main skill, location, an optional CV and consent to share with your organization.</Help>}
  </Group>;
}

export function DesignFields({ draft, onChange, media, choose }: { draft: Draft; onChange: (draft: Draft) => void; media: MediaFile[]; choose: ChooseImage }) {
  const theme = THEMES[draft.theme];
  const shown = readableAccent(draft.accent, theme.bg);
  const [hex, setHex] = useState(draft.accent);
  return <Group title="Design">
    <fieldset><legend className="text-sm font-medium">Theme</legend>
      <div className="mt-2 grid grid-cols-1 gap-2">{(Object.keys(THEMES) as ThemeKey[]).map((key) => { const t = THEMES[key]; const on = key === draft.theme;
        return <button key={key} type="button" aria-pressed={on} onClick={() => onChange({ ...draft, theme: key })} className={`flex items-center gap-3 rounded-md border p-2 text-left text-sm ${on ? "border-primary ring-1 ring-primary" : "border-border"}`}>
          <span aria-hidden className="flex h-9 w-12 shrink-0 items-end gap-0.5 overflow-hidden rounded border p-1" style={{ background: t.bg, borderColor: t.line }}><span className="h-2 w-5 rounded-sm" style={{ background: readableAccent(draft.accent, t.bg).value }} /><span className="h-4 w-3 rounded-sm" style={{ background: t.ink, opacity: 0.7 }} /></span>
          <span className="font-medium" style={{ fontFamily: t.heading }}>{t.name}</span></button>; })}</div></fieldset>
    <div><Label htmlFor="accent-hex">Accent colour</Label>
      <div className="mt-1 flex items-center gap-2"><input type="color" aria-label="Pick the accent colour" className="h-9 w-12 cursor-pointer rounded border border-border bg-white p-0.5" value={draft.accent} onChange={(event) => { setHex(event.target.value); onChange({ ...draft, accent: event.target.value }); }} />
        <Input id="accent-hex" className="font-mono" maxLength={7} value={hex} onChange={(event) => { setHex(event.target.value); if (/^#[0-9a-f]{6}$/i.test(event.target.value)) onChange({ ...draft, accent: event.target.value.toLowerCase() }); }} /></div>
      {shown.adjusted && <Help>Shown as {shown.value} on this theme so text stays readable.</Help>}</div>
    <ImageField label="Logo" fileId={draft.logo_file_id} media={media} choose={choose} onChange={(logo_file_id) => onChange({ ...draft, logo_file_id })} />
    {!draft.logo_file_id && <Help>Without a logo, your organization's name is shown.</Help>}
  </Group>;
}

export function SectionList({ sections, picked, pick, onChange }: { sections: DraftSection[]; picked: string; pick: (id: string) => void; onChange: (sections: DraftSection[]) => void }) {
  const [adding, setAdding] = useState(false);
  const fixed = (section: DraftSection) => section.type === "hero" || section.type === "signup";
  return <div className="space-y-2">
    <ul className="space-y-1">{sections.map((section, index) => <li key={section.id} className={`group/row flex items-center gap-1 rounded-md pr-1 ${picked === section.id ? "bg-primary/10" : "hover:bg-muted"}`}>
      <button type="button" aria-current={picked === section.id ? "true" : undefined} onClick={() => pick(section.id)} className={`min-w-0 flex-1 truncate border-0 bg-transparent px-2 py-2 text-left text-sm ${section.enabled ? "" : "text-text-muted line-through"}`}>{section.title || SECTION_LABELS[section.type]}{section.title !== SECTION_LABELS[section.type] && <span className="block text-xs font-normal text-text-muted no-underline">{SECTION_LABELS[section.type]}</span>}</button>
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
