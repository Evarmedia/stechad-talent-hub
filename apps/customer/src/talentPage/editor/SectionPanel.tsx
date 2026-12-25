import { Fragment, useId, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ClipboardPaste, Copy, CopyPlus, Image, MoreHorizontal, Plus, RotateCcw, Smartphone, Trash2 } from "lucide-react";
import { Accordion } from "@stechad/ui/accordion";
import { Button } from "@stechad/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@stechad/ui/dropdown-menu";
import { Input } from "@stechad/ui/input";
import { Label } from "@stechad/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@stechad/ui/toggle-group";
import type { PageSection } from "../api";
import { textKey, type Part } from "../pageContext";
import type { Color } from "../richDoc";
import { backgroundCss, buttonBox, cardBorder, cardBox, cardColumns, flows, formBox, heroLayout, isPictures, placeOn, sectionPlace, wordsPlace, type Background, type ButtonKey, type ButtonStyle, type PhoneStyle, type Place, type Styles } from "../sectionStyles";
import { READS, contrastOn, luminance, mix, type Colors, type Motion, type Theme } from "../themes";
import { ContrastNote } from "./ColorPicker";
import { Choice, ColorField, FocalField, Fold, Help, ImageField, LineField, RangeField, type ChooseImage, type Problems } from "./controls";
import { LIMITS, SECTION_LABELS, drawnSection, completed, imageUrl, itemWords, move, type DraftItem, type DraftSection, type MediaFile } from "./model";
import { choices, cornersOf } from "./optionPictures";
import { LOOKS, applyLook, fixContrast, hardToRead, isStyled, lookOf, partsOf, put, resetStyles, type LookName } from "./styling";

// Draws the live field for one text of the page; the editor supplies it.
export type TextField = (key: string) => ReactNode;
// The options are grouped, one group open at a time: the section's own, and one for each element it has.
export type PanelGroup = "content" | "style" | "background" | "layout" | "animation" | "phone" | Part;
type Change = (section: DraftSection, group?: string) => void;
export type Props = { section: DraftSection; drawn: PageSection; theme: Theme; colors: Colors; media: MediaFile[]; choose: ChooseImage; problems: Problems; onChange: Change };
const iconButton = "inline-flex h-8 w-8 items-center justify-center rounded-md border-0 bg-transparent text-text-muted hover:bg-muted hover:text-text-main disabled:opacity-30";
const setter = <G extends keyof Styles>({ section, onChange }: Props, group: G) => <K extends keyof NonNullable<Styles[G]>>(key: K, value: NonNullable<Styles[G]>[K] | undefined, undoGroup?: string) =>
  onChange(put(section, group, put(section[group] as NonNullable<Styles[G]>, key, value) as DraftSection[G])!, undoGroup);

const Named = ({ name, children }: { name: string; children: ReactNode }) => <div><p aria-hidden className="mb-1 text-sm">{name}</p>{children}</div>;
// The fields of one item of the newer types. A person's or company's name comes after what it is about.
function ItemFields({ section, index, text, media, choose, problems, onChange }: Omit<Props, "onChange"> & { index: number; text: TextField; onChange: (item: DraftItem, group?: string) => void }) {
  const item = section.items![index], at = (field: string) => `${section.id}.${index}.${field}`, words = [text(textKey(section.id, "title", index)), text(textKey(section.id, "text", index))];
  // Options left empty are left out, as the server wants them.
  const set = (key: "role" | "url", value: string, group?: string) => { const { [key]: _old, ...rest } = item; onChange(value ? { ...rest, [key]: value } : rest, group); };
  // These names are only read out, so they have no styles.
  const named = (label: string, help: string) => <LineField at={at("title")} label={label} value={item.title} maxLength={LIMITS.itemTitle} help={help} problems={problems} onChange={(title, group) => { const { title_rich: _old, ...rest } = item; onChange({ ...rest, title }, group); }} />;
  const picture = (label: string, required?: string) => <ImageField label={label} fileId={item.image_file_id} media={media} choose={choose} whole={section.type === "logos"} required={required} onChange={(image_file_id) => onChange({ ...item, image_file_id })} />;
  switch (section.type) {
    case "stats": return <><Named name="Figure">{words[0]}</Named><Named name="Label">{words[1]}</Named></>;
    case "testimonials": return <><Named name="Quote">{words[1]}</Named><Named name="Name">{words[0]}</Named>
      <LineField at={at("role")} label="Role (optional)" value={item.role} maxLength={LIMITS.role} placeholder="Job title, company" problems={problems} onChange={(role, group) => set("role", role, group)} />{picture("Photo (optional)")}</>;
    case "logos": return <>{picture("Logo", "logo")}{named("Company name", "Read out to people who can't see the logo.")}
      <LineField at={at("url")} label="Web address (optional)" value={item.url} inputMode="url" placeholder="https://" problems={problems} onChange={(url, group) => set("url", url, group)} onLeave={() => { if (item.url && completed(item.url) !== item.url) set("url", completed(item.url), at("url")); }} /></>;
    case "gallery": return <>{picture("Picture", "picture")}{named("Description", "Says what the picture shows, for people who can't see it.")}</>;
    default: return <>{words[0]}{words[1]}</>;
  }
}
function ItemsField({ onChange, ...props }: Omit<Props, "onChange"> & { onChange: (items: DraftItem[], group?: string) => void; text: TextField }) {
  const { section, choose } = props, items = section.items || [], { noun, none } = itemWords(section.type);
  // A picture is needed before the rest of its item, so adding one starts in the library.
  const add = () => { if (isPictures(section)) choose((image_file_id) => { if (image_file_id) onChange([...items, { title: "", image_file_id }]); }); else onChange([...items, { title: "", text: "" }]); };
  return <div className="space-y-3">
    {items.map((_, index) => <fieldset key={index} className="space-y-2 rounded-md border border-border p-3">
      <div className="flex items-center justify-between"><legend className="text-sm font-medium capitalize">{noun} {index + 1}</legend>
        <span className="flex">
          <button type="button" className={iconButton} aria-label={`Move ${noun} ${index + 1} up`} disabled={index === 0} onClick={() => onChange(move(items, index, index - 1))}><ArrowUp className="h-4 w-4" aria-hidden /></button>
          <button type="button" className={iconButton} aria-label={`Move ${noun} ${index + 1} down`} disabled={index === items.length - 1} onClick={() => onChange(move(items, index, index + 1))}><ArrowDown className="h-4 w-4" aria-hidden /></button>
          <button type="button" className={iconButton} aria-label={`Remove ${noun} ${index + 1}`} disabled={items.length === 1 && !none} onClick={() => onChange(items.filter((_, n) => n !== index))}><Trash2 className="h-4 w-4" aria-hidden /></button>
        </span></div>
      <ItemFields {...props} index={index} onChange={(item, group) => onChange(items.map((row, n) => (n === index ? item : row)), group)} />
    </fieldset>)}
    {items.length < LIMITS.items && <Button type="button" size="sm" variant="outline" onClick={add}><Plus className="mr-1 h-4 w-4" aria-hidden />Add {noun}</Button>}
  </div>;
}
function ContentFields(props: Props & { text: TextField }) {
  const { section, onChange, text } = props, video = (video_url: string, group?: string) => onChange({ ...section, video_url }, group), videoKey = `${section.id}.video_url`;
  return <>
    <div><p aria-hidden className="mb-1 text-sm font-medium">Heading</p>{text(textKey(section.id, "title"))}</div>
    {section.body !== undefined && <div><p aria-hidden className="mb-1 text-sm font-medium">Text</p>{text(textKey(section.id, "body"))}</div>}
    <Help>Type here or on the page. Press Alt+F10 in a text for its styles.</Help>
    {section.type === "video" && <LineField at={videoKey} label="Video link" value={section.video_url} inputMode="url" placeholder="https://" problems={props.problems} help="A video on YouTube or Vimeo. Nothing loads from there until a visitor presses play."
      onChange={video} onLeave={() => { const link = section.video_url ?? ""; if (completed(link) !== link) video(completed(link), videoKey); }} />}
    {section.items && <ItemsField {...props} onChange={(items, group) => onChange({ ...section, items }, group)} />}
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

type Appears = Motion | "theme";
function AnimationFields({ onPlay, ...props }: Props & { onPlay: (motion?: Motion) => void }) {
  const set = setter(props, "style");
  return <><Choice<Appears> label="When people scroll here" value={props.section.style?.animation} theme="theme" options={choices.sectionAnimation} onChange={(value) => { const motion = value as Motion | undefined; set("animation", motion); onPlay(motion); }} />
    <Help>What is on screen when the page opens stays still, and so does everything for people who ask for less motion.</Help></>;
}
type PhoneAlign = NonNullable<PhoneStyle["align"]> | "theme";
function PhoneFields({ onPhone, ...props }: Props & { onPhone: boolean }) {
  const { section } = props, phone = section.style?.phone, style = setter(props, "style");
  const set = <K extends keyof PhoneStyle>(key: K, value: PhoneStyle[K] | undefined) => style("phone", put(phone, key, value));
  return <>
    <Help>For phones only. Words and colours are the same everywhere.{onPhone ? "" : " Switch the preview to Phone to see it."}</Help>
    {section.type === "signup" ? <Help>Phones always show the sign-up section.</Help>
      : <label className="flex items-center gap-3 text-sm"><input type="checkbox" className="h-5 w-5 accent-primary" checked={!phone?.hidden} onChange={(event) => set("hidden", event.target.checked ? undefined : true)} />Show this section on phones</label>}
    {!phone?.hidden && <>
      <Choice label="Text size" value={phone?.size} theme="m" options={choices.phoneSize} onChange={(value) => set("size", value)} />
      <Choice<PhoneAlign> label="Alignment" value={phone?.align} theme="theme" options={choices.phoneAlign} onChange={(value) => set("align", value as PhoneStyle["align"])} />
      <Choice label="Space above and below" value={phone?.spacing} theme={section.style?.spacing ?? "normal"} options={choices.spacing} onChange={(value) => set("spacing", value)} /></>}
    {phone && <Button type="button" size="sm" variant="outline" className="h-8" onClick={() => style("phone", undefined)}><RotateCcw className="h-4 w-4" aria-hidden />Same as larger screens</Button>}
  </>;
}

type Shape = NonNullable<NonNullable<Styles["image_style"]>["shape"]>;
// `wide` is for a picture that spans its section.
export function ImageFields({ wide, ...props }: Props & { wide?: boolean }) {
  const { section, drawn, theme, media, choose, onChange } = props, set = setter(props, "image_style"), style = section.image_style, id = useId();
  const layout = section.type === "hero" ? heroLayout({ ...drawn, image_url: "any" }, theme) : "beside", video = section.type === "video", url = imageUrl(media, section.image_file_id);
  return <>
    <ImageField label={video ? "Cover picture" : "Picture"} fileId={section.image_file_id} media={media} choose={choose} onChange={(image_file_id) => onChange({ ...put(section, "image_style", put(style, "focal", undefined))!, image_file_id })} />
    {layout === "band" && <Help>The {theme.name} theme's hero has no picture. Other themes show this one.</Help>}
    {section.type === "text_image" && <Choice label="Side" value={section.image_side || "right"} options={choices.side} onChange={(side) => { if (side) onChange({ ...section, image_side: side }); }} />}
    {video && <Help>Shown until someone presses play. Without one, visitors see a plain cover.</Help>}
    {(section.image_file_id || video) && <>
      {video ? <Choice<Shape | "theme"> label="Shape" value={style?.shape} theme="theme" options={[...choices.videoShape, ...choices.shape]} onChange={(value) => set("shape", value as Shape | undefined)} />
        : <Choice label="Shape" value={style?.shape} theme={layout === "photo" ? undefined : wide || layout === "stacked" || layout === "centered" ? "wide" : "landscape"} options={choices.shape} onChange={(value) => set("shape", value)} />}
      <Choice label="Corners" value={style?.radius} theme={layout === "stacked" && !theme.corners ? "square" : cornersOf(theme.radius)} options={choices.corners} onChange={(value) => set("radius", value)} />
      {url && <FocalField url={url} value={style?.focal} onChange={(focal, group) => set("focal", focal, group)} />}</>}
    {section.image_file_id && <div><Label htmlFor={id}>Alt text</Label><Input id={id} data-draft-text className="mt-1" maxLength={200} value={style?.alt ?? ""} onChange={(event) => set("alt", event.target.value || undefined, "alt")} />
        <Help>Says what the picture shows, for people who can't see it.{section.type === "hero" ? " Left empty, it says your organization at work." : ""}</Help></div>}
  </>;
}

const buttonCorners = (theme: Theme) => theme.corners ?? (theme.radius === "0px" ? "square" : "round");
export function ButtonStyleFields({ button, which, place, theme, colors, set }: Pick<Props, "theme" | "colors"> & { button?: ButtonStyle; which: ButtonKey; place: Place; set: <K extends "variant" | "color" | "shape">(key: K, value: ButtonStyle[K] | undefined, group?: string) => void }) {
  const { variant, behind } = buttonBox(button, which, place, colors);
  return <><Choice label="Style" value={button?.variant} theme={which === "primary" ? "filled" : "outline"} options={choices.variant} onChange={(value) => set("variant", value)} />
    <ColorField label="Colour" value={button?.color} auto={which === "secondary" && variant === "outline" ? place.on.ink : place.on.accent} against={behind} colors={colors} onChange={(color, group) => set("color", color, group)} />
    {variant !== "text" && <Choice label="Shape" value={button?.shape} theme={buttonCorners(theme)} options={choices.corners} onChange={(value) => set("shape", value)} />}</>;
}
const WORDING: Record<ButtonKey, string> = { primary: "Join our talent pool", secondary: "See open roles" };
function ButtonFields({ which, ...props }: Props & { which: ButtonKey }) {
  const { section, drawn, theme, colors, onChange } = props, button = section.buttons?.[which], id = useId();
  const set = <K extends keyof ButtonStyle>(key: K, value: ButtonStyle[K] | undefined, group?: string) => onChange(put(section, "buttons", put(section.buttons, which, put(button, key, value)))!, group);
  return <>
    {which === "secondary" && <><label className="flex items-center gap-3 text-sm"><input type="checkbox" className="h-5 w-5 accent-primary" checked={!button?.hidden} onChange={(event) => set("hidden", event.target.checked ? undefined : true)} />Show this button</label>
      <Help>{heroLayout(drawn, theme) === "photo" ? `The ${theme.name} theme's hero shows only the main button beside a picture.` : "It leads to Open roles, and shows wherever that section does."}</Help></>}
    {!button?.hidden && <>
      <div><Label htmlFor={id}>Wording</Label><Input id={id} data-draft-text className="mt-1" maxLength={60} value={button?.label ?? ""} placeholder={WORDING[which]} onChange={(event) => set("label", event.target.value.trim() ? event.target.value : undefined, `${which}-label`)} /></div>
      <ButtonStyleFields button={button} which={which} place={wordsPlace(drawn, theme, colors)} theme={theme} colors={colors} set={set} /></>}
  </>;
}

export function CardFields(props: Props) {
  const { section, drawn, theme, colors } = props, { cards } = section, set = setter(props, "cards");
  const plain = { ...drawn, cards: undefined }, now = cardBox(drawn, 1, theme, colors), auto = cardBox(plain, 1, theme, colors), all = section.items ? section.items.flatMap((_, index) => cardBox(drawn, index, theme, colors).place.behind) : now.place.behind;
  return <>
    <ColorField label="Background" value={cards?.background} auto={auto.boxed ? auto.place.behind[0] : undefined} colors={colors} onChange={(color, group) => set("background", color, group)} />
    {!isPictures(section) && <ColorField label="Text colour" pinned value={cards?.text_color} auto={cardBox({ ...drawn, cards: put(cards, "text_color", undefined) }, 1, theme, colors).place.on.ink} against={all} colors={colors} onChange={(color, group) => set("text_color", color, group)} />}
    {section.items && <Choice label="Columns" value={cards?.columns} theme={flows(drawn, theme, colors) ? undefined : cardColumns(section, theme)} options={choices.columns} onChange={(value) => set("columns", value)} />}
    {flows(drawn, theme, colors) && <Help>{cards?.columns ? "Choose the same number again to let the logos flow side by side." : "The logos flow side by side. Choose a number to line them up."}</Help>}
    <Choice label="Border" value={cards?.border} theme={cardBorder(section, theme)} options={choices.border} onChange={(value) => set("border", value)} />
    {(now.rule || now.style.border) && <ColorField label={now.rule ? "Line colour" : "Border colour"} value={cards?.border_color} auto={cardBox({ ...drawn, cards: put(cards, "border_color", undefined) }, 1, theme, colors).line} colors={colors} onChange={(color, group) => set("border_color", color, group)} />}
    <Choice label="Shadow" value={cards?.shadow} theme="none" options={choices.shadow} onChange={(value) => set("shadow", value)} />
    {(now.boxed || section.type === "gallery") && <Choice label="Corners" value={cards?.radius} theme={cornersOf(theme.radius)} options={choices.corners} onChange={(value) => set("radius", value)} />}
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
    <Choice label="Button shape" value={form?.button_shape} theme={buttonCorners(theme)} options={choices.corners} onChange={(value) => set("button_shape", value)} />
  </>;
}

// A look as it would come out in this section: its background, its text, and the element it has.
const LOOK_NAMES: Record<LookName, string> = { plain: "Plain", tinted: "Tinted", accent: "Accent", dark: "Dark" };
function LookPicture({ drawn, theme, colors }: Pick<Props, "drawn" | "theme" | "colors">) {
  const { on } = wordsPlace(drawn, theme, colors), item = drawn.items && cardBox(drawn, 1, theme, colors), form = drawn.type === "signup";
  const words = <><span className="block text-sm font-semibold leading-none" style={{ color: on.ink, fontFamily: theme.heading }}>Aa</span><span className="mt-1 block h-[3px] w-4/5 rounded-full" style={{ background: on.muted }} /></>;
  const box = (background: string, line = background) => <span className="h-3 flex-1 rounded-[2px] border" style={{ background, borderColor: line }} />, accent = <span className="mt-1.5 block h-2 w-1/2 rounded-[2px]" style={{ background: on.accent }} />;
  return <span aria-hidden className="block h-12 w-full overflow-hidden rounded border border-black/15 p-1.5 text-left" style={{ background: sectionPlace(drawn, theme, colors).behind[0] }}>
    {form ? <span className="mx-auto -mb-1 block h-full w-4/5 rounded-[2px] px-1 pt-1" style={{ background: wordsPlace(drawn, theme, colors).behind[0] }}>{words}{accent}</span>
      : <>{words}{item ? <span className="mt-1.5 flex gap-1">{[0, 1].map((n) => <Fragment key={n}>{box(item.place.behind[0], item.line)}</Fragment>)}</span> : accent}</>}</span>;
}
function Looks({ section, drawn, theme, colors, onChange }: Props) {
  const now = lookOf(section, theme, colors), id = useId();
  return <div className="pb-3 pt-2"><p id={id} className="mb-1.5 text-sm font-semibold">Look</p>
    <div role="group" aria-labelledby={id} className="grid grid-cols-4 gap-1.5">{LOOKS.map((look) => { const next = applyLook(section, look, theme, colors);
      return <button key={look} type="button" aria-label={`${LOOK_NAMES[look]} look`} aria-pressed={look === now} onClick={() => { if (look !== now) onChange(next); }} className={`min-w-0 rounded-md border p-1 text-[11px] leading-tight focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${look === now ? "border-primary bg-primary/5 font-medium text-primary" : "border-border bg-background text-text-muted hover:bg-muted hover:text-text-main"}`}>
        <LookPicture drawn={{ ...drawnSection(next, []), image_url: drawn.image_url }} theme={theme} colors={colors} /><span className="mt-1 block">{LOOK_NAMES[look]}</span></button>; })}</div></div>;
}

// Last and pinned, so it stays in sight without moving the control being used.
export function HardToRead({ section, theme, colors, media, onChange }: Pick<Props, "section" | "theme" | "colors" | "media" | "onChange">) {
  const find = (row: DraftSection) => hardToRead(row, drawnSection(row, media), theme, colors), problems = find(section), fixable = problems.some(({ fix }) => fix);
  return problems.length > 0 && <div className="sticky -bottom-4 z-10 -mx-4 bg-background p-4 pt-3"><ContrastNote onFix={fixable ? () => onChange(fixContrast(section, find)) : undefined}>
    <p><span className="font-semibold">Hard to read:</span> {problems.map(({ name }, index) => (index ? name[0].toLowerCase() + name.slice(1) : name)).join(", ")}.{fixable ? "" : " No colour reads well on all of this background. Choose two that are closer in brightness."}</p></ContrastNote></div>;
}

const PART_LABELS: Record<Part, string> = { image: "Picture", primary: "Main button", secondary: "Second button", cards: "Cards", form: "Form" };
const NAMED_PARTS: Record<string, string> = { how: "Step cards", faq: "Question cards", stats: "Stat cards", testimonials: "Testimonial cards", logos: "Logo tiles", gallery: "Picture tiles", video: "Cover picture" };
export default function SectionPanel({ text, group, onGroup, copied, onCopy, onPaste, onDuplicate, onPhone, onPlay, content, ...props }: Props & {
  // What takes the place of the usual texts and items: the rows of a blank section.
  content?: ReactNode;
  // Whether the preview is a phone, and what plays an animation in it: the section's own, or without one the page's.
  onPhone: boolean; onPlay: (motion?: Motion) => void;
  text: TextField; group: PanelGroup | ""; onGroup: (group: PanelGroup | "") => void; copied: boolean; onCopy: () => void; onPaste: () => void; onDuplicate?: () => void;
}) {
  const { section, onChange } = props;
  const row = (key: PanelGroup, title: ReactNode, changed: boolean, fields: ReactNode, part?: Part) => <Fold key={key} name={key} title={title} changed={changed}>{fields}
    {part && changed && <Button type="button" size="sm" variant="outline" className="h-8" onClick={() => onChange(resetStyles(section, part))}><RotateCcw className="h-4 w-4" aria-hidden />Reset styles to theme</Button>}</Fold>;
  const { background, text_color, animation, phone, ...layout } = section.style ?? {};
  // Within reach while the preview is a phone, and out of the way otherwise.
  const phones = row("phone", <><Smartphone className="h-4 w-4" aria-hidden />On phones</>, Boolean(phone), <PhoneFields {...props} onPhone={onPhone} />);
  return <div>
    <div className="flex h-7 items-center justify-between pr-8"><h2 data-panel-title tabIndex={-1} className="rounded-sm text-xs font-semibold uppercase tracking-wide text-text-muted focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">{SECTION_LABELS[section.type]}</h2>
      <DropdownMenu><DropdownMenuTrigger asChild><button type="button" className={iconButton} aria-label={`Actions for ${SECTION_LABELS[section.type]}`} title="Actions"><MoreHorizontal className="h-4 w-4" aria-hidden /></button></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          {section.type !== "hero" && section.type !== "signup" && <><DropdownMenuItem disabled={!onDuplicate} onSelect={onDuplicate}><CopyPlus className="mr-2 h-4 w-4" aria-hidden />Duplicate section</DropdownMenuItem><DropdownMenuSeparator /></>}
          <DropdownMenuItem onSelect={onCopy}><Copy className="mr-2 h-4 w-4" aria-hidden />Copy style</DropdownMenuItem>
          <DropdownMenuItem disabled={!copied} onSelect={onPaste}><ClipboardPaste className="mr-2 h-4 w-4" aria-hidden />Paste style</DropdownMenuItem>
          <DropdownMenuItem disabled={!isStyled(section)} onSelect={() => onChange(resetStyles(section))}><RotateCcw className="mr-2 h-4 w-4" aria-hidden />Reset styles to theme</DropdownMenuItem>
        </DropdownMenuContent></DropdownMenu></div>
    <Looks {...props} />
    <Accordion type="single" collapsible value={group} onValueChange={(next) => onGroup(next as PanelGroup | "")}>
      {onPhone && phones}
      {row("content", "Content", false, content ?? <ContentFields {...props} text={text} />)}
      {partsOf(section.type).map((part) => row(part, (part === "cards" || part === "image") && NAMED_PARTS[section.type] || PART_LABELS[part], isStyled(section, part),
        part === "image" ? <ImageFields {...props} /> : part === "cards" ? <CardFields {...props} /> : part === "form" ? <FormFields {...props} /> : <ButtonFields key={part} which={part} {...props} />, part))}
      {row("background", section.type === "signup" ? "Background" : "Background and text", Boolean(background || text_color), <BackgroundFields {...props} />)}
      {row("layout", "Spacing and edges", Object.keys(layout).length > 0, <LayoutFields {...props} />)}
      {row("animation", "Animation", Boolean(animation), <AnimationFields {...props} onPlay={onPlay} />)}
      {!onPhone && phones}
    </Accordion>
    <HardToRead {...props} />
  </div>;
}
