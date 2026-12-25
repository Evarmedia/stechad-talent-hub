import type { CSSProperties } from "react";
import type { PageSection, PublicPage } from "./api";
import type { Align, Color, Size } from "./richDoc";
import { BUTTON_CORNERS, CORNERS, FIELD_CORNERS, READS, colorHex, colorVars, contrastOn, luminance, mix, onAccent, readableOn, type Colors, type Motion, type Radius, type Theme } from "./themes";

// Section and element styles (contract in Evarmedia/stechad-talent-hub#148). Anything left out is drawn as the theme
// draws it. What a style does to colours is worked out here once, for the page and for the editor's contrast checks.
export type Focal = { x: number; y: number };
export type Background = { kind: "color"; color: Color } | { kind: "gradient"; from: Color; to: Color; angle: 0 | 45 | 90 | 135 | 180 | 225 | 270 | 315 }
  // The draft names the image by its file; the page gets its address in the same place.
  | { kind: "image"; image_file_id?: string; image_url?: string | null; overlay: Color; overlay_opacity: number; focal?: Focal };
export type Spacing = "none" | "compact" | "normal" | "roomy";
// What a section does differently on phones (narrower than 640px). Words and colours are the same everywhere.
export type PhoneStyle = { size?: Size; align?: Align; spacing?: Spacing; hidden?: boolean };
export type SectionStyle = { background?: Background; text_color?: Color; spacing?: Spacing; width?: "narrow" | "normal" | "wide" | "full"; divider?: "none" | "line" | "slant" | "curve"; animation?: Motion; phone?: PhoneStyle };
export type ImageStyle = { shape?: "landscape" | "square" | "portrait" | "wide"; radius?: Radius; focal?: Focal; alt?: string };
export type ButtonStyle = { label?: string; variant?: "filled" | "outline" | "text"; color?: Color; shape?: Radius; hidden?: boolean };
export type ButtonKey = "primary" | "secondary";
export type CardStyle = { background?: Color; text_color?: Color; border?: "none" | "line" | "strong"; border_color?: Color; shadow?: "none" | "soft" | "strong"; radius?: Radius; columns?: 1 | 2 | 3 | 4 };
export type FormStyle = { background?: Color; text_color?: Color; border_color?: Color; radius?: Radius; button_color?: Color; button_shape?: Radius };
export type Styles = { style?: SectionStyle; image_style?: ImageStyle; buttons?: Partial<Record<ButtonKey, ButtonStyle>>; cards?: CardStyle; form?: FormStyle };

const SHADOWS = { none: undefined, soft: "0 1px 3px rgb(0 0 0 / 0.1), 0 8px 24px rgb(0 0 0 / 0.08)", strong: "0 4px 10px rgb(0 0 0 / 0.14), 0 20px 48px rgb(0 0 0 / 0.24)" };
// Where a block narrower than its place goes.
export const sideCss = (align?: Align): CSSProperties => (align === "center" ? { marginInline: "auto" } : align === "right" ? { marginLeft: "auto" } : {});
export const focalCss = (focal?: Focal) => (focal ? `${focal.x}% ${focal.y}%` : undefined);

// A place on the page: the colours behind it, and the theme's colours adjusted to read there.
export type Place = { behind: string[]; on: Colors };
export function placeOn(behind: string[], colors: Colors, chosen = true): Place {
  const base = behind[Math.floor(behind.length / 2)], accent = readableOn(colors.accent, behind);
  // The theme's own grounds keep the theme's own colours; what sits on one of them takes the other. Its accent is only
  // sure to read on its first ground, which is left alone until someone chooses the other.
  if (behind.every((ground) => ground === colors.bg || ground === colors.surface)) return { behind, on: { ...colors, ...(chosen ? { accent, on_accent: onAccent(accent) } : {}), bg: base, surface: base === colors.bg ? colors.surface : colors.bg } };
  const ink = readableOn(contrastOn(colors.ink, behind) > contrastOn(colors.bg, behind) ? colors.ink : colors.bg, behind);
  const muted = contrastOn(colors.muted, behind) >= READS ? colors.muted : readableOn(mix(ink, base, 0.75), behind);
  return { behind, on: { ...colors, accent, on_accent: onAccent(accent), ink, muted, bg: base, surface: mix(ink, base, 0.07), line: mix(ink, base, 0.2) } };
}
// On the accent itself everything takes the colour that reads there: the band hero and the Bold theme's first card.
const placeOnAccent = (on: Colors): Place => ({ behind: [on.accent], on: { ...on, accent: on.on_accent, on_accent: on.accent, ink: on.on_accent, muted: on.on_accent, line: on.on_accent, bg: on.accent } });
function inked(place: Place, color: Color | undefined, colors: Colors): Place {
  if (!color) return place;
  const ink = colorHex(color, colors);
  return { ...place, on: { ...place.on, ink, muted: ink } };
}

// What a section and its elements need to draw themselves at a place.
export type Look = { page: PublicPage; theme: Theme; colors: Colors; place: Place; edge?: Edge; phoneEdge?: Edge; heading: CSSProperties; muted: CSSProperties; link: CSSProperties };
export const lookAt = (look: Omit<Look, "place" | "muted" | "link">, place: Place): Look => ({ ...look, place, muted: { color: place.on.muted }, link: { color: place.on.accent } });

// An image counts as its overlay, and a gradient as its two ends and its middle.
function behindOf(background: Background, colors: Colors) {
  if (background.kind !== "gradient") return [colorHex(background.kind === "image" ? background.overlay : background.color, colors)];
  const from = colorHex(background.from, colors), to = colorHex(background.to, colors);
  return [from, mix(from, to, 0.5), to];
}
export const backgroundCss = (background: Background, colors: Colors) => (background.kind === "gradient" ? `linear-gradient(${background.angle}deg, ${colorHex(background.from, colors)}, ${colorHex(background.to, colors)})` : behindOf(background, colors)[0]);

const ON_SURFACE = ["about", "roles", "faq", "testimonials"];
// Without its photo, the photo hero is a band of the accent like the Bold theme's.
export const heroLayout = (section: PageSection, theme: Theme) => (theme.hero === "photo" && !section.image_url ? "band" : theme.hero);
export const isBand = (section: PageSection, theme: Theme) => section.type === "hero" && !section.style?.background && heroLayout(section, theme) === "band";
export function sectionPlace(section: PageSection, theme: Theme, colors: Colors): Place {
  const { background, text_color } = section.style ?? {};
  const place = background ? placeOn(behindOf(background, colors), colors) : isBand(section, theme) || section.type === "cta" ? placeOnAccent(colors) : placeOn([ON_SURFACE.includes(section.type) ? colors.surface : colors.bg], colors, false);
  return inked(place, text_color, colors);
}
// Where the section's heading and text sit: usually on the section, otherwise on the card or form that holds them.
export function wordsPlace(section: PageSection, theme: Theme, colors: Colors): Place {
  if (section.type === "signup") return formBox(section, theme, colors).place;
  if (section.type === "hero" && heroLayout(section, theme) === "photo") return inked(placeOn([colors.surface], colors, false), section.style?.text_color, colors);
  return sectionPlace(section, theme, colors);
}

// How a section's items look before anyone styles them. Items without a box of their own have lines between them.
type OfType = Pick<PageSection, "type">;
const cardKind = (section: OfType, theme: Theme) => (section.type === "why" || section.type === "testimonials" ? theme.cards : "plain");
export const cardBorder = (section: OfType, theme: Theme) => ({ cards: "line", blocks: "none", lines: undefined, plain: section.type === "faq" || section.type === "stats" ? undefined : "none" } as const)[cardKind(section, theme)];
export function cardColumns(section: OfType & { items?: unknown[] }, theme: Theme): 1 | 2 | 3 | 4 {
  const count = section.items?.length || 1;
  switch (section.type) {
    // As many as leave the last row least empty.
    case "stats": return count < 5 ? count as 1 | 2 | 3 | 4 : count === 5 || count % 3 === 0 ? 3 : 4;
    case "testimonials": case "gallery": return count === 4 ? 2 : Math.min(count, 3) as 1 | 2 | 3;
    case "logos": return 4;
    case "how": return 3;
    case "faq": return 1;
    default: return theme.cards === "lines" ? 1 : 2;
  }
}
// Items that are a picture alone, with no words on them.
export const isPictures = ({ type }: OfType) => type === "logos" || type === "gallery";
// Logos are mostly made for a light page, so on anything darker each gets a light tile.
export const isLight = (color: string) => luminance(color) > 0.5;
const lightTile = (section: OfType, ground: string, colors: Colors): Color | undefined => (section.type === "logos" && !isLight(ground) ? (isLight(colors.bg) ? "bg" : "ink") : undefined);
// The Bold theme fills its first card with the accent, until the cards get a background.
export const isAccentCard = (section: PageSection, index: number, theme: Theme) => cardKind(section, theme) === "blocks" && index === 0 && !section.cards?.background;
export function cardBox(section: PageSection, index: number, theme: Theme, colors: Colors) {
  const { text_color, border, border_color, shadow = "none", radius } = section.cards ?? {};
  const outer = sectionPlace(section, theme, colors), background = section.cards?.background ?? lightTile(section, outer.on.bg, colors), kind = cardKind(section, theme), edge = border ?? cardBorder(section, theme) ?? "none";
  const boxed = Boolean(background) || kind === "cards" || kind === "blocks" || edge !== "none" || shadow !== "none";
  const onAccentCard = isAccentCard(section, index, theme);
  const own = !boxed ? outer : onAccentCard ? placeOnAccent(outer.on) : placeOn([background ? colorHex(background, colors) : outer.on.surface], colors, Boolean(background || section.style?.background || section.type === "blank"));
  const place = inked(own, text_color ?? (background || onAccentCard ? undefined : section.style?.text_color), colors);
  const line = border_color ? colorHex(border_color, colors) : edge === "strong" ? place.on.ink : outer.on.line;
  const style: CSSProperties = { color: place.on.ink, ...(boxed ? { background: place.behind[0], borderRadius: radius ? CORNERS[radius] : theme.radius, border: edge === "none" ? undefined : `${edge === "strong" ? 2 : 1}px solid ${line}`, boxShadow: SHADOWS[shadow] } : {}) };
  return { place, boxed, style, line, rule: boxed || border === "none" || cardBorder(section, theme) ? undefined : `1px solid ${line}` };
}

// Logos without tiles need no grid: they flow side by side until someone chooses columns.
export const flows = (section: PageSection, theme: Theme, colors: Colors) => section.type === "logos" && !cardBox(section, 0, theme, colors).boxed;

// The panel around the sign-up form. The form itself reads these variables, whichever step it shows.
export function formBox(section: Styles & { type: string }, theme: Theme, colors: Colors) {
  const { background, text_color, border_color, radius, button_color, button_shape } = section.form ?? {};
  const own = background ? colorHex(background, colors) : section.style?.background ? placeOn(behindOf(section.style.background, colors), colors).on.surface : undefined;
  const place = inked(own ? placeOn([own], colors) : { behind: [theme.key === "dark" ? colors.surface : colors.bg], on: colors }, text_color ?? (background ? undefined : section.style?.text_color), colors);
  const line = border_color ? colorHex(border_color, colors) : place.on.line, button = button_color && colorHex(button_color, colors);
  // The fields share the border's colour, unless that would hide where they are.
  const fields = contrastOn(line, place.behind) < 1.2 && border_color ? place.on.line : line;
  const style = {
    ...colorVars({ ...place.on, line: fields }), color: place.on.ink, background: place.behind[0], borderColor: line, borderRadius: radius ? CORNERS[radius] : theme.radius,
    ...(own ? { "--tp-error": readableOn("#dc2626", place.behind) } : {}), ...(radius ? { "--tp-field-radius": FIELD_CORNERS[radius] } : {}),
    ...(button ? { "--tp-button": button, "--tp-on-button": onAccent(button) } : {}), ...(button_shape ? { "--tp-pill": BUTTON_CORNERS[button_shape] } : {}),
  } as CSSProperties;
  return { place, style };
}

const SHAPES = { landscape: "4 / 3", square: "1", portrait: "3 / 4", wide: "21 / 9" };
// Where a picture spans the section, a tall shape gets narrower rather than taller than the screen.
const SPAN_WIDTH = { landscape: undefined, square: 640, portrait: 480, wide: undefined };
export function pictureBox({ image_style }: Pick<PageSection, "image_style">, radius?: string, spans?: boolean): CSSProperties {
  const { shape, radius: corners } = image_style ?? {};
  return { borderRadius: corners ? CORNERS[corners] : radius, aspectRatio: shape && SHAPES[shape], maxWidth: shape && spans ? SPAN_WIDTH[shape] : undefined };
}

export function buttonBox(button: ButtonStyle | undefined, which: ButtonKey, place: Place, colors: Colors) {
  const { color, shape, variant = which === "primary" ? "filled" : "outline" } = button ?? {};
  const chosen = color && colorHex(color, colors);
  // The theme draws the second button's outline in its line colour, with plain text.
  const tone = chosen ?? (which === "secondary" && variant === "outline" ? undefined : place.on.accent);
  const style = {
    ...(variant !== "filled" ? tone && { color: tone, borderColor: tone } : chosen && { "--tp-button": chosen, "--tp-on-button": onAccent(chosen) }), ...(shape && { "--tp-pill": BUTTON_CORNERS[shape] }),
  } as CSSProperties;
  // What the button's colour has to read against: its own words when it is filled.
  return { variant, style, behind: variant === "filled" ? [onAccent(tone)] : place.behind };
}

// The edge a slanted or curved divider cuts into the top of the section below it.
export const EDGE = 40;
export type Edge = "slant" | "curve";
export const edgeOf = (section?: PageSection): Edge | undefined => (section?.style?.divider === "slant" || section?.style?.divider === "curve" ? section.style.divider : undefined);
export const hiddenOnPhones = (section: PageSection) => Boolean(section.style?.phone?.hidden);
// The edge that cuts into what comes after these sections. On phones it is that of the last one that shows there.
export const edgesAfter = (sections: PageSection[]) => ({ edge: edgeOf(sections[sections.length - 1]), phoneEdge: edgeOf(sections.filter((section) => !hiddenOnPhones(section)).pop()) });
export function edgeClip(edge: Edge) {
  const steps = edge === "slant" ? 1 : 32;
  const top = Array.from({ length: steps + 1 }, (_, n) => { const x = n / steps; return `${x * 100}% ${(edge === "slant" ? 1 - x : 4 * x * (1 - x)) * EDGE}px`; });
  return `polygon(${top.join(", ")}, 100% 100%, 0 100%)`;
}
