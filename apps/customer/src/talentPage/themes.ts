import type { CSSProperties } from "react";
import { isHex, type BrandColor, type Color, type Size, type ThemeColor } from "./richDoc";

// The typefaces a page can use. A key names a role, so the family behind it can change. All are self-hosted (fonts.css):
// a public page makes no third-party font requests. `tracking` is the letter spacing that suits it as a heading.
export type Font = "inter" | "montserrat" | "serif" | "friendly" | "condensed" | "technical";
export const FONTS: Record<Font, { name: string; css: string; tracking: string }> = {
  inter: { name: "Inter", css: "'TP Inter', Roboto, sans-serif", tracking: "-0.025em" },
  montserrat: { name: "Montserrat", css: "'TP Montserrat', 'TP Inter', sans-serif", tracking: "-0.025em" },
  serif: { name: "Serif", css: "'TP Serif', 'TP Serif Fallback', serif", tracking: "-0.015em" },
  friendly: { name: "Friendly", css: "'TP Friendly', 'TP Friendly Fallback', sans-serif", tracking: "-0.015em" },
  condensed: { name: "Narrow", css: "'TP Condensed', 'TP Condensed Fallback', sans-serif", tracking: "-0.005em" },
  technical: { name: "Technical", css: "'TP Technical', 'TP Technical Fallback', monospace", tracking: "-0.03em" },
};
// The five talent page themes chosen in the prototype (branch prototype/talent-page).
export type ThemeKey = "clean" | "editorial" | "bold" | "warm" | "dark";
export type Theme = {
  key: ThemeKey; name: string; heading: string; body: string; bg: string; surface: string; ink: string; muted: string; line: string;
  radius: string;
  // Set only when the page chooses them for itself (see pageLook).
  corners?: Radius; tracking?: string;
  hero: "split" | "stacked" | "band" | "photo" | "centered"; cards: "cards" | "lines" | "blocks";
};
const sans = FONTS.inter.css;
export const THEMES: Record<ThemeKey, Theme> = {
  clean: { key: "clean", name: "Clean", heading: sans, body: sans, bg: "#ffffff", surface: "#f8fafc", ink: "#0f172a", muted: "#64748b", line: "#e2e8f0", radius: "14px", hero: "split", cards: "cards" },
  editorial: { key: "editorial", name: "Editorial", heading: "ui-serif, Georgia, Cambria, 'Times New Roman', serif", body: sans, bg: "#faf7f2", surface: "#f3eee6", ink: "#1c1917", muted: "#6b625a", line: "#e4dccf", radius: "4px", hero: "stacked", cards: "lines" },
  bold: { key: "bold", name: "Bold", heading: FONTS.montserrat.css, body: sans, bg: "#ffffff", surface: "#f4f4f5", ink: "#09090b", muted: "#52525b", line: "#d4d4d8", radius: "0px", hero: "band", cards: "blocks" },
  warm: { key: "warm", name: "Warm", heading: FONTS.montserrat.css, body: sans, bg: "#fff8f0", surface: "#ffffff", ink: "#292524", muted: "#78716c", line: "#f1e4d3", radius: "22px", hero: "photo", cards: "cards" },
  dark: { key: "dark", name: "Dark", heading: sans, body: sans, bg: "#0b0f14", surface: "#121821", ink: "#e6edf3", muted: "#9aa7b4", line: "#223040", radius: "12px", hero: "centered", cards: "cards" },
};
export const themeFor = (key: string | undefined): Theme => THEMES[(key && key in THEMES ? key : "clean") as ThemeKey];

// WCAG contrast. The accent is nudged darker (light grounds) or lighter (dark grounds) until it reads on the ground.
const channel = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
export const luminance = (hex: string) => { const n = parseInt(hex.slice(1), 16); return 0.2126 * channel(n >> 16) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255); };
export const contrast = (a: string, b: string) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
export type Radius = "square" | "soft" | "round";
export const CORNERS: Record<Radius, string> = { square: "0px", soft: "12px", round: "28px" };
export const BUTTON_CORNERS: Record<Radius, string> = { square: "0px", soft: "10px", round: "999px" };
export const FIELD_CORNERS: Record<Radius, string> = { square: "0px", soft: "10px", round: "18px" };
const shade = (hex: string, step: number) => "#" + [16, 8, 0].map((s) => Math.max(0, Math.min(255, ((parseInt(hex.slice(1), 16) >> s) & 255) + step)).toString(16).padStart(2, "0")).join("");
export function readableAccent(accent: unknown, bg: string) {
  const start = isHex(accent) ? accent.toLowerCase() : "#2563eb";
  const dark = luminance(bg) < 0.2;
  let value = start;
  for (let tries = 0; contrast(value, bg) < 4.5 && tries < 40; tries += 1) value = shade(value, dark ? 8 : -8);
  return { value, adjusted: value !== start };
}
// The Dark theme's cards and forms are lighter than its ground, so its accent has to read on those too.
export const themeAccent = (theme: Theme, accent: unknown) => readableAccent(accent, theme.key === "dark" ? theme.surface : theme.bg);
export const mix = (a: string, b: string, share: number) => "#" + [16, 8, 0].map((s) => Math.round(((parseInt(a.slice(1), 16) >> s) & 255) * share + ((parseInt(b.slice(1), 16) >> s) & 255) * (1 - share)).toString(16).padStart(2, "0")).join("");
// The least contrast a colour has on any of the colours behind it: a gradient has several.
export const contrastOn = (color: string, behind: string[]) => Math.min(...behind.map((ground) => contrast(color, ground)));
export const READS = 4.5;
// The same colour, taken towards white or black only as far as it needs to read.
export function readableOn(color: string, behind: string[]) {
  const end = contrastOn("#ffffff", behind) > contrastOn("#000000", behind) ? "#ffffff" : "#000000";
  for (let share = 100; share > 0; share -= 5) { const value = mix(color, end, share / 100); if (contrastOn(value, behind) >= READS) return value; }
  return end;
}
// Text on an accent-coloured button: whichever of near-black or white reads better, or black on the few mid tones where neither does.
export const onAccent = (accent: string) => { const better = contrast(accent, "#0b0f14") > contrast(accent, "#ffffff") ? "#0b0f14" : "#ffffff"; return contrast(accent, better) < READS ? "#000000" : better; };

// The one place a stored colour gets its value. Theme and brand colours are references, so they follow the theme, the
// accent and the palette. themeColors gives the hex behind each (swatches, contrast); colorCss is how a colour is drawn.
export type BrandEntry = { id: string; name: string; color: string };
export type Colors = Record<ThemeColor, string> & { [brand: BrandColor]: string };
export function themeColors(theme: Theme, accentInput: string, palette: BrandEntry[] = []): Colors {
  const accent = themeAccent(theme, accentInput).value;
  return { accent, on_accent: onAccent(accent), ink: theme.ink, muted: theme.muted, bg: theme.bg, surface: theme.surface, line: theme.line, ...Object.fromEntries(palette.map(({ id, color }) => [`brand:${id}`, color])) };
}
// The text colour stands in for a brand colour that is gone, as for a moment after undoing the step that added it.
export const colorHex = (color: Color, colors: Colors) => (isHex(color) ? color : colors[color as keyof Colors] ?? colors.ink);
const varName = (name: string) => name.replace(/[_:]/, "-");
export const colorCss = (color: Color) => (isHex(color) ? color : /^([a-z_]+|brand:[a-z0-9-]+)$/.test(color) ? `var(--tp-theme-${varName(color)})` : undefined);

// Colours travel as variables. --tp-theme-* are the theme's own and the brand's, set once for the page, and draw the
// colours people chose. --tp-* are the theme's ones that read where they are: a section sets them again for its own background.
export const colorVars = (colors: Colors, prefix = "") => Object.fromEntries(Object.entries(colors).filter(([name]) => prefix || !name.startsWith("brand:")).map(([name, value]) => [`--tp-${prefix}${varName(name)}`, value])) as CSSProperties;

// How a section appears when someone scrolls to it (reveal.ts).
export type Motion = "none" | "fade" | "slide";
// What the whole page shares: its theme with the page's own fonts and corners in it, its colours, and the root's style.
export type PageStyle = { heading_font?: Font; body_font?: Font; base_size?: "s" | "m" | "l"; radius?: Radius; animation?: Motion };
export type PageDesign = { theme: string; accent: string; palette?: BrandEntry[]; page_style?: PageStyle };
const SCALE = { s: 0.925, m: undefined, l: 1.125 };
export function pageLook({ theme: key, accent, palette, page_style = {} }: PageDesign): { theme: Theme; colors: Colors; style: CSSProperties } {
  const { heading_font: heading, body_font: body, radius: corners, base_size = "m" } = page_style, own = themeFor(key), square = own.radius === "0px";
  const theme: Theme = { ...own, ...(heading && { heading: FONTS[heading].css, tracking: FONTS[heading].tracking }), ...(body && { body: FONTS[body].css }), ...(corners && { corners, radius: CORNERS[corners] }) };
  const colors = themeColors(theme, accent, palette);
  const style = {
    ...colorVars(colors, "theme-"), ...colorVars(colors), "--tp-radius": theme.radius,
    "--tp-field-radius": corners ? FIELD_CORNERS[corners] : square ? "0px" : "10px", "--tp-pill": corners ? BUTTON_CORNERS[corners] : square ? "0px" : "999px",
    ...(SCALE[base_size] && { "--tp-scale": SCALE[base_size] }), background: theme.bg, color: theme.ink, fontFamily: theme.body,
  } as CSSProperties;
  return { theme, colors, style };
}
// A page with its own text size scales every text class it uses. Small print stays at 12px or more, and headings keep
// their size on phones, where a long word would run out of room. A class with its own leading keeps that.
type TextClass = [name: string, size: number, line?: number];
const TEXTS: TextClass[] = [["text-xs", 0.75, 1], ["text-sm", 0.875, 1.25], ["text-lg", 1.125, 1.75], ["text-xl", 1.25, 1.75]], HEADINGS: TextClass[] = [["text-3xl", 1.875, 2.25], ["text-4xl", 2.25, 2.5], ["text-5xl", 3]];
const scaled = (classes: TextClass[], on = "--tp-scale", by = "var(--tp-scale)") => classes.map(([name, size, line]) => `[style*="${on}"] .${name}{font-size:max(.75rem,calc(${size}rem*${by}))}${line ? ` [style*="${on}"] .${name}:not([class*=leading-]){line-height:calc(${line}rem*${by})}` : ""}`).join(" ");
const TP_SCALE = `.tp[style*="--tp-scale"]{font-size:calc(1rem*var(--tp-scale))} ${scaled(TEXTS)}`
  + ` @media (min-width:640px){${scaled([...HEADINGS, ["sm\\:text-4xl", 2.25, 2.5], ["sm\\:text-5xl", 3], ["sm\\:text-6xl", 3.75]])}}`;
// What a section changes on phones only. Its text size is one more step on top of the page's, and single texts keep their
// own steps on top of that; headings, which leave out the page's size on phones, take the section's.
export const PHONE_SIZES: Record<Size, number> = { s: 0.85, m: 1, l: 1.1, xl: 1.25, "2xl": 1.4 };
const both = "var(--tp-scale,1)*var(--tp-phone)", LISTS = ":is(.list-disc,.list-decimal)";
// Alignment wins over the one a text has. tp-line holds text or buttons in a row; tp-mark is a block that moves whole, as lists do.
const aligned = (["left", "center", "right"] as const).map((side) => { const at = `[data-phone-align=${side}]`, justify = side === "center" ? side : side === "left" ? "flex-start" : "flex-end";
  return `${at},${at} :is(.tp-line,[style*=text-align]){text-align:${side}!important;justify-content:${justify}!important} ${at} :is(.tp-mark,.list-disc,.list-decimal){margin-left:${side === "left" ? 0 : "auto"}!important;margin-right:${side === "right" ? 0 : "auto"}!important}`; }).join(" ");
const TP_PHONE = `@media not all and (min-width:640px){[style*="--tp-phone"]{font-size:calc(1rem*${both})} ${scaled(TEXTS, "--tp-phone", both)} ${scaled(HEADINGS, "--tp-phone", "var(--tp-phone)")}`
  + ` ${aligned} [data-phone-align] ${LISTS}{width:fit-content} [data-phone-align] ${LISTS},[data-phone-align] ${LISTS} [style*=text-align]{text-align:left!important}}`;
// Scoped resets: the app's base styles colour every heading and whiten every button.
// :where keeps them as weak as the base rules they undo, so utility classes still win.
export const TP_RESET = ":where(.tp) :is(h1,h2,h3){color:inherit} :where(.tp) button{background:transparent;border:0}"
  // Text sizes are steps around the theme's own size, gentler on phones.
  + " .tp-size-s{font-size:.85em} .tp-size-l{font-size:1.1em} .tp-size-xl{font-size:1.25em} .tp-size-2xl{font-size:1.4em}"
  + " @media (min-width:640px){.tp-size-l{font-size:1.2em} .tp-size-xl{font-size:1.45em} .tp-size-2xl{font-size:1.75em}}"
  + " [class*=tp-size-]{line-height:1.5} :is(h1,h2,h3) [class*=tp-size-]{line-height:1.1}"
  // An aligned list moves as a block, so its bullets stay beside its words.
  + " :is(ul,ol):has([data-align=center],[data-align=right]){width:fit-content;margin-left:auto} :is(ul,ol):has([data-align=center]){margin-right:auto} li [data-align]{text-align:left!important} "
  // On phones, where everything is one column, a word wider than the screen breaks instead of making the page scroll sideways.
  + " @media not all and (min-width:768px){.tp :is(h1,h2,h3,summary,.tp-text,[data-text]){overflow-wrap:anywhere}} "
  // Only a script marks a section as waiting to appear (reveal.ts). Paper and people who ask for less motion never wait.
  + " @media screen and (prefers-reduced-motion:no-preference){[data-wait]{opacity:0}} "
  + TP_SCALE + " " + TP_PHONE;
// --tp-button is a button colour someone chose; without one a button takes the accent.
const button = "inline-flex min-h-11 items-center justify-center rounded-[var(--tp-pill)] px-5 text-sm font-semibold transition-transform hover:-translate-y-px active:translate-y-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tp-accent)] disabled:opacity-60";
export const tpButton = `${button} bg-[var(--tp-button,var(--tp-accent))] text-[var(--tp-on-button,var(--tp-on-accent))]`;
export const tpGhost = `${button} border border-[var(--tp-line)]`;
export const tpTextButton = `${button} !px-0 underline-offset-4 hover:underline`;
