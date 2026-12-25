import { useId, useRef, useState, type DragEvent, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowLeft, Briefcase, Building2, CirclePlay, Eye, EyeOff, GripVertical, Handshake, HelpCircle, Images, LayoutPanelLeft, ListOrdered, Megaphone, MessageSquareQuote, Plus, RotateCcw, SquareDashed, ThumbsUp, Trash2, TrendingUp, type LucideIcon } from "lucide-react";
import { Accordion } from "@stechad/ui/accordion";
import { Button } from "@stechad/ui/button";
import { Input } from "@stechad/ui/input";
import { Label } from "@stechad/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@stechad/ui/popover";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { FONTS, THEMES, pageLook, readableAccent, themeAccent, type BrandEntry, type Font, type Motion, type PageStyle, type ThemeKey } from "../themes";
import { LayoutPicker, StarterPicker } from "./BlankTools";
import { ContrastNote, HexField } from "./ColorPicker";
import { newRow, starterRows } from "./blank";
import { Choice, Fold, Help, ImageField, type ChooseImage } from "./controls";
import { once } from "./frame";
import { ADDABLE, LIMITS, SECTION_LABELS, drawnSection, move, newSection, pageApi, sectionName, type Draft, type DraftSection, type EditorState, type MediaFile } from "./model";
import { choices, cornerChoices, fontChoices } from "./optionPictures";
import { applyLook, brandUses, fixContrast, hardToRead, isStyled, lookOf, newBrandColor, put, removeBrandColor } from "./styling";

const iconButton = "inline-flex h-8 w-8 items-center justify-center rounded-md border-0 bg-transparent text-text-muted hover:bg-muted hover:text-text-main disabled:opacity-30";
const Group = ({ title, children }: { title: string; children: ReactNode }) => <section className="space-y-4"><h3 className="text-xs font-semibold uppercase tracking-wide text-text-muted">{title}</h3>{children}</section>;

type DesignProps = { draft: Draft; onChange: (draft: Draft, group?: string) => void };
// Heading and body fonts that go well together, each drawn in itself. The first is the theme's own.
const PAIRS: [heading?: Font, body?: Font][] = [[], ["montserrat", "inter"], ["serif", "inter"], ["inter", "serif"], ["friendly", "friendly"], ["condensed", "inter"], ["technical", "inter"], ["serif", "friendly"]];
function PageStyleFields({ draft, onChange, onPlay }: DesignProps & { onPlay: (motion: Motion) => void }) {
  const own = THEMES[draft.theme], style = draft.page_style;
  const set = <K extends keyof PageStyle>(from: PageStyle | undefined, key: K, value: PageStyle[K] | "theme") => put(from, key, value === "theme" ? undefined : value as PageStyle[K]);
  const change = (page_style: PageStyle | undefined) => onChange(put(draft, "page_style", page_style)!);
  const font = (key: "heading_font" | "body_font", label: string, theme: string, weight: number) => <Choice label={label} value={style?.[key] as Font | "theme" | undefined} theme="theme" options={fontChoices(theme, weight)} columns={4} onChange={(value) => change(set(style, key, value))} />;
  return <><Fold name="fonts" title="Fonts" changed={Boolean(style?.heading_font || style?.body_font)}>
    <div role="group" aria-label="Font pairs" className="grid grid-cols-2 gap-2">{PAIRS.map(([heading, body]) => { const on = style?.heading_font === heading && style?.body_font === body;
      return <button key={`${heading}-${body}`} type="button" aria-pressed={on} onClick={() => change(set(set(style, "heading_font", heading), "body_font", body))} className={`min-w-0 rounded-md border px-2.5 py-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${on ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border bg-background hover:bg-muted"}`}>
        <span className="block truncate text-base font-semibold leading-snug" style={{ fontFamily: heading ? FONTS[heading].css : own.heading }}>{heading ? FONTS[heading].name : `${own.name} theme`}</span>
        <span className="block truncate text-xs text-text-muted" style={{ fontFamily: body ? FONTS[body].css : own.body }}>{!body ? "Its own fonts" : body === heading ? "for everything" : `with ${FONTS[body].name} text`}</span></button>; })}</div>
    {font("heading_font", "Heading font", own.heading, 600)}{font("body_font", "Text font", own.body, 400)}</Fold>
  <Fold name="page" title="Text size and corners" changed={Boolean(style?.base_size || style?.radius)}>
    <Choice label="Text size" value={style?.base_size} theme="m" options={choices.size} onChange={(value) => change(set(style, "base_size", value))} />
    <Choice label="Corners" value={style?.radius as NonNullable<PageStyle["radius"]> | "theme" | undefined} theme="theme" options={cornerChoices(own.radius)} onChange={(value) => change(set(style, "radius", value))} />
    <Help>For the whole page. Corners set on a picture, button, card or form stay as they are.</Help></Fold>
  <Fold name="animation" title="Animation" changed={Boolean(style?.animation)}>
    <Choice label="When people scroll to a section" value={style?.animation} theme="none" options={choices.animation} onChange={(value) => { change(set(style, "animation", value)); onPlay(value ?? "none"); }} />
    <Help>A section can have its own. What is on screen when the page opens stays still, and so does everything for people who ask for less motion.</Help></Fold></>;
}
function BrandFields({ draft, onChange, onRemove }: DesignProps & { onRemove: (entry: BrandEntry) => void }) {
  const palette = draft.palette ?? [], change = (id: string, values: Partial<BrandEntry>, group?: string) => onChange({ ...draft, palette: palette.map((entry) => (entry.id === id ? { ...entry, ...values } : entry)) }, group);
  // Focus goes to a new colour's name, and back to the button when a colour is removed.
  const [fresh, setFresh] = useState(""), add = useRef<HTMLButtonElement>(null);
  return <Fold name="brand" title="Brand colours" changed={false}>
    <Help>Your own colours, offered in every colour picker. Changing one here changes it everywhere it's used.</Help>
    {palette.length > 0 && <ul className="space-y-3">{palette.map((entry, index) => { const name = entry.name.trim() || `brand colour ${index + 1}`;
      return <li key={entry.id} className="space-y-2 rounded-md border border-border p-2.5">
        <div className="flex items-center gap-1"><Input data-draft-text aria-label={`Name of brand colour ${index + 1}`} aria-invalid={!entry.name.trim()} autoFocus={entry.id === fresh} className="h-9" maxLength={LIMITS.brandName} value={entry.name} placeholder="Name" onFocus={(event) => { if (entry.id === fresh) { event.target.select(); setFresh(""); } }} onChange={(event) => change(entry.id, { name: event.target.value }, `name-${entry.id}`)} />
          <button type="button" className={iconButton} aria-label={`Remove ${name}`} onClick={() => { onRemove(entry); if (!brandUses(draft, entry).length) add.current?.focus(); }}><Trash2 className="h-4 w-4" aria-hidden /></button></div>
        <HexField label={name} value={entry.color} onChange={(color, group) => change(entry.id, { color }, group)} /></li>; })}</ul>}
    {palette.length < LIMITS.palette ? <Button ref={add} data-add-color type="button" size="sm" variant="outline" onClick={() => { const entry = newBrandColor(palette, readableAccent(draft.accent, "#ffffff").value); setFresh(entry.id); onChange({ ...draft, palette: [...palette, entry] }); }}><Plus className="h-4 w-4" aria-hidden />Add colour</Button>
      : <Help>That's all {LIMITS.palette}. Remove one to add another.</Help>}</Fold>;
}

export function DesignFields({ draft, onChange, media, choose, onReset, onRemoveColor, onPlay }: DesignProps & { onPlay: (motion: Motion) => void; media: MediaFile[]; choose: ChooseImage; onReset: () => void; onRemoveColor: (entry: BrandEntry) => void }) {
  const { theme, colors } = pageLook(draft);
  // A new theme or accent puts new colours behind the ones people chose, so say which sections that hurts.
  const find = (section: DraftSection) => hardToRead(section, drawnSection(section, media), theme, colors);
  const problems = draft.sections.map((section) => ({ section, found: find(section) })).filter(({ found }) => found.length);
  const fix = () => onChange({ ...draft, sections: draft.sections.map((section) => fixContrast(section, find)) });
  const shown = themeAccent(theme, draft.accent);
  const accentId = useId();
  // The Dark look takes a different colour on the Dark theme, so sections that have it keep it.
  const setTheme = (key: ThemeKey) => { const next = pageLook({ ...draft, theme: key }); onChange({ ...draft, theme: key, sections: draft.sections.map((section) => (lookOf(section, theme, colors) === "dark" ? applyLook(section, "dark", next.theme, next.colors) : section)) }); };
  return <Group title="Design">
    {problems.length > 0 && <ContrastNote onFix={problems.some(({ found }) => found.some((row) => row.fix)) ? fix : undefined}><p><span className="font-semibold">Hard to read</span> with these colours: something you coloured in {problems.map(({ section }) => sectionName(section)).join(", ")}.</p></ContrastNote>}
    <fieldset><legend className="text-sm font-medium">Theme</legend>
      <div className="mt-2 grid grid-cols-1 gap-2">{(Object.keys(THEMES) as ThemeKey[]).map((key) => { const t = THEMES[key]; const on = key === draft.theme;
        return <button key={key} type="button" aria-pressed={on} onClick={() => setTheme(key)} className={`flex items-center gap-3 rounded-md border p-2 text-left text-sm ${on ? "border-primary ring-1 ring-primary" : "border-border"}`}>
          <span aria-hidden className="flex h-9 w-12 shrink-0 items-end gap-0.5 overflow-hidden rounded border p-1" style={{ background: t.bg, borderColor: t.line }}><span className="h-2 w-5 rounded-sm" style={{ background: themeAccent(t, draft.accent).value }} /><span className="h-4 w-3 rounded-sm" style={{ background: t.ink, opacity: 0.7 }} /></span>
          <span className="font-medium" style={{ fontFamily: t.heading }}>{t.name}</span></button>; })}</div></fieldset>
    <div><Label htmlFor={accentId}>Accent colour</Label>
      <div className="mt-1"><HexField id={accentId} label="the accent colour" value={draft.accent} onChange={(accent, group) => onChange({ ...draft, accent }, group)} /></div>
      {shown.adjusted && <Help>Shown as {shown.value} on this theme so text stays readable.</Help>}</div>
    <ImageField label="Logo" fileId={draft.logo_file_id} media={media} choose={choose} onChange={(logo_file_id) => onChange({ ...draft, logo_file_id })} />
    {!draft.logo_file_id && <Help>Without a logo, your organization's name is shown.</Help>}
    <Accordion type="single" collapsible className="border-t border-border"><PageStyleFields draft={draft} onChange={onChange} onPlay={onPlay} /><BrandFields draft={draft} onChange={onChange} onRemove={onRemoveColor} /></Accordion>
    <div><Button type="button" size="sm" variant="outline" disabled={!draft.page_style && !draft.sections.some((section) => isStyled(section))} onClick={onReset}><RotateCcw className="h-4 w-4" aria-hidden />Reset styles to theme</Button>
      <Help>Takes the page and every section back to how the theme draws them. Words, pictures and brand colours stay.</Help></div>
  </Group>;
}

const ABOUT_SECTIONS: Record<(typeof ADDABLE)[number], [icon: LucideIcon, about: string]> = {
  about: [Building2, "Who you are"], why: [ThumbsUp, "Reasons to join, as cards"], stats: [TrendingUp, "Your key figures, large"],
  testimonials: [MessageSquareQuote, "Quotes about your work"], logos: [Handshake, "Companies you work with"], gallery: [Images, "Photos side by side"],
  text_image: [LayoutPanelLeft, "A text beside a picture"], video: [CirclePlay, "One from YouTube or Vimeo"], how: [ListOrdered, "Steps, numbered in order"],
  faq: [HelpCircle, "Answers people can open"], roles: [Briefcase, "Your public jobs, up to date"], cta: [Megaphone, "A message and a button"],
  blank: [SquareDashed, "Build your own from rows, columns and elements"],
};
// A blank section starts from a layout or a starter, chosen in the same place. Focus then goes on into the section.
function AddSection({ signup, onAdd }: { signup: string; onAdd: (section: DraftSection) => void }) {
  const [open, setOpen] = useState(false), [blank, setBlank] = useState(false), added = useRef(false);
  const start = (rows: DraftSection["rows"]) => { added.current = true; setOpen(false); onAdd({ ...newSection("blank"), rows }); };
  return <Popover open={open} onOpenChange={(next) => { if (next) setBlank(false); setOpen(next); }}>
    <PopoverTrigger asChild><Button type="button" size="sm" variant="outline" className="w-full"><Plus className="mr-1 h-4 w-4" aria-hidden />Add section</Button></PopoverTrigger>
    <PopoverContent onClickCapture={once} side="right" align="end" sideOffset={12} collisionPadding={12} aria-label="Choose a section to add" className="max-h-[var(--radix-popover-content-available-height)] w-[480px] overflow-y-auto p-2" onCloseAutoFocus={(event) => { if (added.current) event.preventDefault(); added.current = false; }}>
      {blank ? <div className="space-y-3 p-1">
        <div className="flex items-center gap-1"><button type="button" autoFocus className={iconButton} aria-label="Back to all sections" onClick={() => setBlank(false)}><ArrowLeft className="h-4 w-4" aria-hidden /></button><h2 className="text-sm font-semibold">Blank section</h2></div>
        <section><h3 className="px-2 text-xs font-medium text-text-muted">Start with an empty layout</h3><LayoutPicker onPick={(layout) => start([newRow(layout)])} /></section>
        <section><h3 className="px-2 text-xs font-medium text-text-muted">Or fill in a starter</h3><StarterPicker onPick={(starter) => start(starterRows(starter, signup))} /></section></div>
      : <ul className="grid grid-cols-2 gap-1">{ADDABLE.map((type) => { const [Icon, about] = ABOUT_SECTIONS[type];
        return <li key={type} className={type === "blank" ? "col-span-2" : ""}><button type="button" onClick={() => { if (type === "blank") setBlank(true); else { setOpen(false); onAdd(newSection(type)); } }} className="flex h-full w-full items-center gap-3 rounded-md border-0 bg-transparent p-2 text-left hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary"><Icon className="h-5 w-5" aria-hidden /></span>
          <span className="min-w-0"><span className="block text-sm font-medium text-text-main">{SECTION_LABELS[type]}</span><span className="block text-xs text-text-muted">{about}</span></span></button></li>; })}</ul>}
    </PopoverContent></Popover>;
}

export function SectionList({ sections, shown, picked, pick, onChange, onAdd }: {
  sections: DraftSection[]; picked: string; pick: (id: string) => void; onChange: (sections: DraftSection[]) => void; onAdd: (section: DraftSection) => void;
  // The sections visitors get: the ones with something to show.
  shown: { id: string }[];
}) {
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
      <button type="button" aria-current={picked === section.id ? "true" : undefined} onClick={() => pick(section.id)} className={`min-w-0 flex-1 truncate border-0 bg-transparent py-2 pl-3 pr-1 text-left text-sm ${section.enabled ? "" : "text-text-muted line-through"}`}>{sectionName(section)}{sectionName(section) !== SECTION_LABELS[section.type] && <span className="block text-xs font-normal text-text-muted no-underline">{SECTION_LABELS[section.type]}</span>}{section.enabled && section.style?.phone?.hidden && <span className="block whitespace-normal text-xs font-normal text-text-muted">Hidden on phones</span>}{section.enabled && !shown.some(({ id }) => id === section.id) && <span className="block whitespace-normal text-xs font-normal text-text-muted">Empty, not shown</span>}</button>
      {/* Controls show on the picked row, and on hover or keyboard focus, so titles keep their room. */}
      <span className={`items-center ${picked === section.id ? "flex" : "hidden group-hover/row:flex group-focus-within/row:flex"}`}>
      <button type="button" className={iconButton} aria-label={`Move ${sectionName(section)} up`} disabled={index === 0} onClick={() => onChange(move(sections, index, index - 1))}><ArrowUp className="h-4 w-4" aria-hidden /></button>
      <button type="button" className={iconButton} aria-label={`Move ${sectionName(section)} down`} disabled={index === sections.length - 1} onClick={() => onChange(move(sections, index, index + 1))}><ArrowDown className="h-4 w-4" aria-hidden /></button>
      {section.type !== "signup" && <button type="button" className={iconButton} aria-label={`${section.enabled ? "Hide" : "Show"} ${sectionName(section)}`} aria-pressed={!section.enabled} onClick={() => onChange(sections.map((row) => (row.id === section.id ? { ...row, enabled: !row.enabled } : row)))}>{section.enabled ? <Eye className="h-4 w-4" aria-hidden /> : <EyeOff className="h-4 w-4" aria-hidden />}</button>}
      {!fixed(section) && <button type="button" className={iconButton} aria-label={`Delete ${sectionName(section)}`} onClick={() => onChange(sections.filter((row) => row.id !== section.id))}><Trash2 className="h-4 w-4" aria-hidden /></button>}
    </span>
    </li>)}</ul>
    {sections.length < LIMITS.sections && <AddSection signup={sections.find(({ type }) => type === "signup")!.id} onAdd={onAdd} />}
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
