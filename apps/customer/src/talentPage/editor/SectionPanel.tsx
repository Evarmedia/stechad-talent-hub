import { useId, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ClipboardPaste, Copy, CopyPlus, Image, MoreHorizontal, Plus, RotateCcw, Trash2 } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@stechad/ui/accordion";
import { Button } from "@stechad/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@stechad/ui/dropdown-menu";
import { Input } from "@stechad/ui/input";
import { Label } from "@stechad/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@stechad/ui/toggle-group";
import type { PageSection } from "../api";
import { textKey, type Part } from "../pageContext";
import type { Color } from "../richDoc";
import { backgroundCss, buttonBox, cardBorder, cardBox, cardColumns, formBox, heroLayout, placeOn, sectionPlace, wordsPlace, type Background, type ButtonKey, type ButtonStyle, type Radius, type Styles } from "../sectionStyles";
import { READS, contrastOn, luminance, mix, type Colors, type Theme } from "../themes";
import { ContrastNote } from "./ColorPicker";
import { Choice, ColorField, FocalField, Help, ImageField, RangeField, type ChooseImage } from "./controls";
import { LIMITS, SECTION_LABELS, drawnSection, imageUrl, itemNoun, move, type DraftItem, type DraftSection, type MediaFile } from "./model";
import { choices } from "./optionPictures";
import { fixContrast, hardToRead, isStyled, partsOf, put, resetStyles } from "./styling";

// Draws the live field for one text of the page; the editor supplies it.
export type TextField = (key: string) => ReactNode;
// The options are grouped, one group open at a time: the section's own, and one for each element it has.
export type PanelGroup = "content" | "background" | "layout" | Part;
type Change = (section: DraftSection, group?: string) => void;
type Props = { section: DraftSection; drawn: PageSection; theme: Theme; colors: Colors; media: MediaFile[]; choose: ChooseImage; onChange: Change };
const iconButton = "inline-flex h-8 w-8 items-center justify-center rounded-md border-0 bg-transparent text-text-muted hover:bg-muted hover:text-text-main disabled:opacity-30";
// The option a theme's own corners are closest to.
const cornersOf = (radius: string): Radius => (parseFloat(radius) === 0 ? "square" : parseFloat(radius) < 18 ? "soft" : "round");
const setter = <G extends keyof Styles>({ section, onChange }: Props, group: G) => <K extends keyof NonNullable<Styles[G]>>(key: K, value: NonNullable<Styles[G]>[K] | undefined, undoGroup?: string) =>
  onChange(put(section, group, put(section[group] as NonNullable<Styles[G]>, key, value) as DraftSection[G])!, undoGroup);

function ItemsField({ section, onChange, text }: { section: DraftSection; onChange: (items: DraftItem[]) => void; text: TextField }) {
  const items = section.items || [];
  const noun = itemNoun(section.type);
  return <div className="space-y-3">
    {items.map((_, index) => <fieldset key={index} className="space-y-2 rounded-md border border-border p-3">
      <div className="flex items-center justify-between"><legend className="text-sm font-medium capitalize">{noun} {index + 1}</legend>
        <span className="flex">
          <button type="button" className={iconButton} aria-label={`Move ${noun} ${index + 1} up`} disabled={index === 0} onClick={() => onChange(move(items, index, index - 1))}><ArrowUp className="h-4 w-4" aria-hidden /></button>
          <button type="button" className={iconButton} aria-label={`Move ${noun} ${index + 1} down`} disabled={index === items.length - 1} onClick={() => onChange(move(items, index, index + 1))}><ArrowDown className="h-4 w-4" aria-hidden /></button>
          <button type="button" className={iconButton} aria-label={`Remove ${noun} ${index + 1}`} disabled={items.length === 1} onClick={() => onChange(items.filter((_, n) => n !== index))}><Trash2 className="h-4 w-4" aria-hidden /></button>
        </span></div>
      {text(textKey(section.id, "title", index))}{text(textKey(section.id, "text", index))}
    </fieldset>)}
    {items.length < LIMITS.items && <Button type="button" size="sm" variant="outline" onClick={() => onChange([...items, { title: "", text: "" }])}><Plus className="mr-1 h-4 w-4" aria-hidden />Add {noun}</Button>}
  </div>;
}
function ContentFields({ section, onChange, text }: Props & { text: TextField }) {
  return <>
    <div><p aria-hidden className="mb-1 text-sm font-medium">Heading</p>{text(textKey(section.id, "title"))}</div>
    {section.body !== undefined && <div><p aria-hidden className="mb-1 text-sm font-medium">Text</p>{text(textKey(section.id, "body"))}</div>}
    <Help>Type here or on the page. Press Alt+F10 in a text for its styles.</Help>
    {section.items && <ItemsField section={section} text={text} onChange={(items) => onChange({ ...section, items })} />}
    {section.type === "roles" && <Help>Lists your open jobs marked "Show on your public talent page and job board", newest first.</Help>}
    {section.type === "signup" && <Help>The sign-up form itself is fixed: name, email, main skill, location, an optional CV and consent to share with your organization.</Help>}
  </>;
}

const ANGLES = [[0, "Up"], [45, "Up and right"], [90, "Right"], [135, "Down and right"], [180, "Down"], [225, "Down and left"], [270, "Left"], [315, "Up and left"]] as const;
function BackgroundFields(props: Props) {
  const { section, drawn, theme, colors, media, choose } = props, set = setter(props, "style"), background = section.style?.background;
  const change = (value: Background | undefined, group?: string) => set("background", value, group);
  const themed = sectionPlace({ ...drawn, style: undefined }, theme, colors).behind[0], dark: Color = luminance(colors.ink) < luminance(colors.bg) ? "ink" : "bg";
  // Each kind starts from something that shows at once, and that plain text reads on.
  const start = {
    color: (): Background => ({ kind: "color", color: themed === colors.accent ? dark : "accent" }),
    gradient: (): Background => {
      const reads = (to: Color) => { const ends = [colors[dark], mix(colors[dark], colors[to], 0.5), colors[to]]; return contrastOn(placeOn(ends, colors).on.ink, ends) >= READS; };
      return { kind: "gradient", from: dark, to: (["accent", "muted", "line"] as const).find(reads) ?? "surface", angle: 135 };
    },
  };
  const pickImage = (id: string | null) => change(!id ? undefined : { kind: "image", image_file_id: id, overlay: background?.kind === "image" ? background.overlay : dark, overlay_opacity: background?.kind === "image" ? background.overlay_opacity : 60 });
  const swatch = (css: string) => <span aria-hidden className="h-6 w-9 rounded border border-black/20" style={{ background: css }} />;
  return <>
    <Choice label="Background" value={background?.kind} theme={"theme" as Background["kind"] | "theme"} options={[
      { value: "theme", label: "Theme", picture: swatch(themed) }, { value: "color", label: "Colour", picture: swatch(background?.kind === "color" ? backgroundCss(background, colors) : colors.accent) },
      { value: "gradient", label: "Gradient", picture: swatch(backgroundCss(background?.kind === "gradient" ? background : start.gradient(), colors)) },
      { value: "image", label: "Picture", picture: <Image className="h-6 w-6" strokeWidth={1.5} aria-hidden /> }]}
      onChange={(kind) => { if (kind === background?.kind) return; if (kind === "image") choose(pickImage); else change(kind === "color" || kind === "gradient" ? start[kind]() : undefined); }} />
    {background?.kind === "color" && <ColorField label="Colour" required value={background.color} colors={colors} onChange={(color, group) => change({ ...background, color: color! }, group)} />}
    {background?.kind === "gradient" && <>
      <ColorField label="From" required value={background.from} colors={colors} onChange={(from, group) => change({ ...background, from: from! }, group)} />
      <ColorField label="To" required value={background.to} colors={colors} onChange={(to, group) => change({ ...background, to: to! }, group)} />
      <div><p id="gradient-direction" className="mb-1.5 text-sm">Direction</p><ToggleGroup type="single" aria-labelledby="gradient-direction" className="grid grid-cols-8 gap-1" value={String(background.angle)} onValueChange={(next) => { if (next) change({ ...background, angle: Number(next) as typeof background.angle }); }}>
        {ANGLES.map(([angle, label]) => <ToggleGroupItem key={angle} value={String(angle)} aria-label={label} title={label} className="h-8 border border-border bg-background px-0 text-text-muted hover:bg-muted data-[state=on]:border-primary data-[state=on]:bg-primary/5 data-[state=on]:text-primary"><ArrowUp className="h-4 w-4" style={{ transform: `rotate(${angle}deg)` }} aria-hidden /></ToggleGroupItem>)}</ToggleGroup></div></>}
    {background?.kind === "image" && <>
      <ImageField label="Background picture" fileId={background.image_file_id} media={media} choose={choose} onChange={pickImage} />
      {imageUrl(media, background.image_file_id) && <FocalField url={imageUrl(media, background.image_file_id)!} value={background.focal} onChange={(focal, group) => change(put(background, "focal", focal), group)} />}
      <ColorField label="Overlay" required value={background.overlay} colors={colors} onChange={(overlay, group) => change({ ...background, overlay: overlay! }, group)} />
      <RangeField label="Overlay strength" value={background.overlay_opacity} max={90} onChange={(overlay_opacity, group) => change({ ...background, overlay_opacity }, group)} />
      <Help>The overlay keeps text readable. Text colours follow it, so keep it strong over a busy picture.</Help></>}
    {section.type !== "signup" && <ColorField label="Text colour" pinned value={section.style?.text_color} auto={wordsPlace({ ...drawn, style: put(drawn.style, "text_color", undefined) }, theme, colors).on.ink} against={wordsPlace(drawn, theme, colors).behind} colors={colors} onChange={(color, group) => set("text_color", color, group)} />}
  </>;
}
function LayoutFields(props: Props) {
  const { style } = props.section, set = setter(props, "style");
  return <><Choice label="Space above and below" value={style?.spacing} theme="normal" options={choices.spacing} onChange={(value) => set("spacing", value)} />
    <Choice label={props.section.type === "signup" ? "Form width" : "Content width"} value={style?.width} theme="normal" options={choices.width} onChange={(value) => set("width", value)} />
    <Choice label="Bottom edge" value={style?.divider} theme="none" options={choices.divider} onChange={(value) => set("divider", value)} /></>;
}

function ImageFields(props: Props) {
  const { section, drawn, theme, media, choose, onChange } = props, set = setter(props, "image_style"), style = section.image_style, id = useId();
  const layout = section.type === "hero" ? heroLayout({ ...drawn, image_url: "any" }, theme) : "beside", url = imageUrl(media, section.image_file_id);
  return <>
    <ImageField label="Picture" fileId={section.image_file_id} media={media} choose={choose} onChange={(image_file_id) => onChange({ ...put(section, "image_style", put(style, "focal", undefined))!, image_file_id })} />
    {layout === "band" && <Help>The {theme.name} theme's hero has no picture. Other themes show this one.</Help>}
    {section.type === "text_image" && <Choice label="Side" value={section.image_side || "right"} options={choices.side} onChange={(side) => { if (side) onChange({ ...section, image_side: side }); }} />}
    {section.image_file_id && <>
      <Choice label="Shape" value={style?.shape} theme={layout === "photo" ? undefined : layout === "stacked" || layout === "centered" ? "wide" : "landscape"} options={choices.shape} onChange={(value) => set("shape", value)} />
      <Choice label="Corners" value={style?.radius} theme={layout === "stacked" ? "square" : cornersOf(theme.radius)} options={choices.corners} onChange={(value) => set("radius", value)} />
      {url && <FocalField url={url} value={style?.focal} onChange={(focal, group) => set("focal", focal, group)} />}
      <div><Label htmlFor={id}>Alt text</Label><Input id={id} data-draft-text className="mt-1" maxLength={200} value={style?.alt ?? ""} onChange={(event) => set("alt", event.target.value || undefined, "alt")} />
        <Help>Says what the picture shows, for people who can't see it.{section.type === "hero" ? " Left empty, it says your organization at work." : ""}</Help></div></>}
  </>;
}

const WORDING: Record<ButtonKey, string> = { primary: "Join our talent pool", secondary: "See open roles" };
function ButtonFields({ which, ...props }: Props & { which: ButtonKey }) {
  const { section, drawn, theme, colors, onChange } = props, button = section.buttons?.[which], id = useId();
  const set = <K extends keyof ButtonStyle>(key: K, value: ButtonStyle[K] | undefined, group?: string) => onChange(put(section, "buttons", put(section.buttons, which, put(button, key, value)))!, group);
  const place = wordsPlace(drawn, theme, colors), { variant, behind } = buttonBox(button, which, place, colors);
  return <>
    {which === "secondary" && <><label className="flex items-center gap-3 text-sm"><input type="checkbox" className="h-5 w-5 accent-primary" checked={!button?.hidden} onChange={(event) => set("hidden", event.target.checked ? undefined : true)} />Show this button</label>
      <Help>{heroLayout(drawn, theme) === "photo" ? `The ${theme.name} theme's hero shows only the main button beside a picture.` : "It leads to Open roles, and shows while the page has that section."}</Help></>}
    {!button?.hidden && <>
      <div><Label htmlFor={id}>Wording</Label><Input id={id} data-draft-text className="mt-1" maxLength={60} value={button?.label ?? ""} placeholder={WORDING[which]} onChange={(event) => set("label", event.target.value.trim() ? event.target.value : undefined, `${which}-label`)} /></div>
      <Choice label="Style" value={button?.variant} theme={which === "primary" ? "filled" : "outline"} options={choices.variant} onChange={(value) => set("variant", value)} />
      <ColorField label="Colour" value={button?.color} auto={which === "secondary" && variant === "outline" ? place.on.ink : place.on.accent} against={behind} colors={colors} onChange={(color, group) => set("color", color, group)} />
      {variant !== "text" && <Choice label="Shape" value={button?.shape} theme={theme.radius === "0px" ? "square" : "round"} options={choices.corners} onChange={(value) => set("shape", value)} />}</>}
  </>;
}

function CardFields(props: Props) {
  const { section, drawn, theme, colors } = props, { cards } = section, set = setter(props, "cards");
  const plain = { ...drawn, cards: undefined }, now = cardBox(drawn, 1, theme, colors), auto = cardBox(plain, 1, theme, colors), all = (section.items ?? []).flatMap((_, index) => cardBox(drawn, index, theme, colors).place.behind);
  return <>
    <ColorField label="Background" value={cards?.background} auto={auto.boxed ? auto.place.behind[0] : undefined} colors={colors} onChange={(color, group) => set("background", color, group)} />
    <ColorField label="Text colour" pinned value={cards?.text_color} auto={cardBox({ ...drawn, cards: put(cards, "text_color", undefined) }, 1, theme, colors).place.on.ink} against={all} colors={colors} onChange={(color, group) => set("text_color", color, group)} />
    <Choice label="Columns" value={cards?.columns} theme={cardColumns(section, theme)} options={choices.columns} onChange={(value) => set("columns", value)} />
    <Choice label="Border" value={cards?.border} theme={cardBorder(section, theme)} options={choices.border} onChange={(value) => set("border", value)} />
    {(now.rule || now.style.border) && <ColorField label={now.rule ? "Line colour" : "Border colour"} value={cards?.border_color} auto={cardBox({ ...drawn, cards: put(cards, "border_color", undefined) }, 1, theme, colors).line} colors={colors} onChange={(color, group) => set("border_color", color, group)} />}
    <Choice label="Shadow" value={cards?.shadow} theme="none" options={choices.shadow} onChange={(value) => set("shadow", value)} />
    {now.boxed && <Choice label="Corners" value={cards?.radius} theme={cornersOf(theme.radius)} options={choices.corners} onChange={(value) => set("radius", value)} />}
  </>;
}

function FormFields(props: Props) {
  const { section, drawn, theme, colors } = props, { form } = section, set = setter(props, "form");
  const without = (key: keyof NonNullable<typeof form>) => formBox({ ...drawn, form: put(form, key, undefined) }, theme, colors).place, now = formBox(drawn, theme, colors).place, button = form?.button_color;
  return <>
    <ColorField label="Background" value={form?.background} auto={without("background").behind[0]} colors={colors} onChange={(color, group) => set("background", color, group)} />
    <ColorField label="Text colour" pinned value={form?.text_color} auto={without("text_color").on.ink} against={now.behind} colors={colors} onChange={(color, group) => set("text_color", color, group)} />
    <ColorField label="Border colour" value={form?.border_color} auto={now.on.line} colors={colors} onChange={(color, group) => set("border_color", color, group)} />
    <Choice label="Corners" value={form?.radius} theme={cornersOf(theme.radius)} options={choices.corners} onChange={(value) => set("radius", value)} />
    <ColorField label="Button colour" value={button} auto={now.on.accent} against={buttonBox({ color: button }, "primary", now, colors).behind} colors={colors} onChange={(color, group) => set("button_color", color, group)} />
    <Choice label="Button shape" value={form?.button_shape} theme={theme.radius === "0px" ? "square" : "round"} options={choices.corners} onChange={(value) => set("button_shape", value)} />
  </>;
}

const PART_LABELS: Record<Part, string> = { image: "Picture", primary: "Main button", secondary: "Second button", cards: "Cards", form: "Form" };
const itemsLabel = (section: DraftSection) => ({ how: "Step cards", faq: "Question cards" } as Record<string, string>)[section.type] ?? PART_LABELS.cards;
export default function SectionPanel({ text, group, onGroup, copied, onCopy, onPaste, onDuplicate, ...props }: Props & {
  text: TextField; group: PanelGroup | ""; onGroup: (group: PanelGroup | "") => void; copied: boolean; onCopy: () => void; onPaste: () => void; onDuplicate?: () => void;
}) {
  const { section, theme, colors, media, onChange } = props, find = (row: DraftSection) => hardToRead(row, drawnSection(row, media), theme, colors), problems = find(section), fixable = problems.some(({ fix }) => fix);
  const row = (key: PanelGroup, title: string, changed: boolean, fields: ReactNode, part?: Part) => <AccordionItem key={key} value={key} data-group={key} className="-mx-1">
    <AccordionTrigger className="rounded-sm border-0 bg-transparent px-1 py-3 text-left text-sm font-semibold text-text-main hover:no-underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
      <span className="flex items-center gap-2">{title}{changed && <><span aria-hidden title="Changed from the theme" className="h-1.5 w-1.5 rounded-full bg-primary" /><span className="sr-only">, changed from the theme</span></>}</span></AccordionTrigger>
    <AccordionContent className="space-y-4 px-1">{fields}
      {part && changed && <Button type="button" size="sm" variant="outline" className="h-8" onClick={() => onChange(resetStyles(section, part))}><RotateCcw className="h-4 w-4" aria-hidden />Reset styles to theme</Button>}</AccordionContent></AccordionItem>;
  const { background, text_color, ...layout } = section.style ?? {};
  return <div>
    <div className="flex h-7 items-center justify-between pr-8"><h2 className="text-xs font-semibold uppercase tracking-wide text-text-muted">{SECTION_LABELS[section.type]}</h2>
      <DropdownMenu><DropdownMenuTrigger asChild><button type="button" className={iconButton} aria-label={`Actions for ${SECTION_LABELS[section.type]}`} title="Actions"><MoreHorizontal className="h-4 w-4" aria-hidden /></button></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          {section.type !== "hero" && section.type !== "signup" && <><DropdownMenuItem disabled={!onDuplicate} onSelect={onDuplicate}><CopyPlus className="mr-2 h-4 w-4" aria-hidden />Duplicate section</DropdownMenuItem><DropdownMenuSeparator /></>}
          <DropdownMenuItem onSelect={onCopy}><Copy className="mr-2 h-4 w-4" aria-hidden />Copy style</DropdownMenuItem>
          <DropdownMenuItem disabled={!copied} onSelect={onPaste}><ClipboardPaste className="mr-2 h-4 w-4" aria-hidden />Paste style</DropdownMenuItem>
          <DropdownMenuItem disabled={!isStyled(section)} onSelect={() => onChange(resetStyles(section))}><RotateCcw className="mr-2 h-4 w-4" aria-hidden />Reset styles to theme</DropdownMenuItem>
        </DropdownMenuContent></DropdownMenu></div>
    <Accordion type="single" collapsible value={group} onValueChange={(next) => onGroup(next as PanelGroup | "")}>
      {row("content", "Content", false, <ContentFields {...props} text={text} />)}
      {partsOf(section.type).map((part) => row(part, part === "cards" ? itemsLabel(section) : PART_LABELS[part], isStyled(section, part),
        part === "image" ? <ImageFields {...props} /> : part === "cards" ? <CardFields {...props} /> : part === "form" ? <FormFields {...props} /> : <ButtonFields key={part} which={part} {...props} />, part))}
      {row("background", section.type === "signup" ? "Background" : "Background and text", Boolean(background || text_color), <BackgroundFields {...props} />)}
      {row("layout", "Spacing and edges", Object.keys(layout).length > 0, <LayoutFields {...props} />)}
    </Accordion>
    {/* Last and pinned, so it stays in sight without moving the control being used. */}
    {problems.length > 0 && <div className="sticky -bottom-4 z-10 -mx-4 bg-background p-4 pt-3"><ContrastNote onFix={fixable ? () => onChange(fixContrast(section, find)) : undefined}>
      <p><span className="font-semibold">Hard to read:</span> {problems.map(({ name }, index) => (index ? name[0].toLowerCase() + name.slice(1) : name)).join(", ")}.{fixable ? "" : " No colour reads well on all of this background. Choose two that are closer in brightness."}</p></ContrastNote></div>}
  </div>;
}
