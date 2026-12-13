import type { CSSProperties } from "react";
// The five talent page themes chosen in the prototype (branch prototype/talent-page).
// Fonts are the self-hosted Inter and Montserrat or the system serif: a public page makes no third-party font requests.
export type ThemeKey = "clean" | "editorial" | "bold" | "warm" | "dark";
export type Theme = {
  key: ThemeKey; name: string; heading: string; body: string; bg: string; surface: string; ink: string; muted: string; line: string;
  radius: string; hero: "split" | "stacked" | "band" | "photo" | "centered"; cards: "cards" | "lines" | "blocks";
};
const sans = "Inter, Roboto, sans-serif";
export const THEMES: Record<ThemeKey, Theme> = {
  clean: { key: "clean", name: "Clean", heading: sans, body: sans, bg: "#ffffff", surface: "#f8fafc", ink: "#0f172a", muted: "#64748b", line: "#e2e8f0", radius: "14px", hero: "split", cards: "cards" },
  editorial: { key: "editorial", name: "Editorial", heading: "ui-serif, Georgia, Cambria, 'Times New Roman', serif", body: sans, bg: "#faf7f2", surface: "#f3eee6", ink: "#1c1917", muted: "#6b625a", line: "#e4dccf", radius: "4px", hero: "stacked", cards: "lines" },
  bold: { key: "bold", name: "Bold", heading: "Montserrat, Inter, sans-serif", body: sans, bg: "#ffffff", surface: "#f4f4f5", ink: "#09090b", muted: "#52525b", line: "#d4d4d8", radius: "0px", hero: "band", cards: "blocks" },
  warm: { key: "warm", name: "Warm", heading: "Montserrat, Inter, sans-serif", body: sans, bg: "#fff8f0", surface: "#ffffff", ink: "#292524", muted: "#78716c", line: "#f1e4d3", radius: "22px", hero: "photo", cards: "cards" },
  dark: { key: "dark", name: "Dark", heading: sans, body: sans, bg: "#0b0f14", surface: "#121821", ink: "#e6edf3", muted: "#9aa7b4", line: "#223040", radius: "12px", hero: "centered", cards: "cards" },
};
export const themeFor = (key: string | undefined): Theme => THEMES[(key && key in THEMES ? key : "clean") as ThemeKey];

// WCAG contrast. The accent is nudged darker (light grounds) or lighter (dark grounds) until it reads on the ground.
const channel = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
export const luminance = (hex: string) => { const n = parseInt(hex.slice(1), 16); return 0.2126 * channel(n >> 16) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255); };
export const contrast = (a: string, b: string) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const shade = (hex: string, step: number) => "#" + [16, 8, 0].map((s) => Math.max(0, Math.min(255, ((parseInt(hex.slice(1), 16) >> s) & 255) + step)).toString(16).padStart(2, "0")).join("");
const isHex = (value: unknown): value is string => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
export function readableAccent(accent: unknown, bg: string) {
  const start = isHex(accent) ? accent.toLowerCase() : "#2563eb";
  const dark = luminance(bg) < 0.2;
  let value = start;
  for (let tries = 0; contrast(value, bg) < 4.5 && tries < 40; tries += 1) value = shade(value, dark ? 8 : -8);
  return { value, adjusted: value !== start };
}
// Text on an accent-coloured button: whichever of near-black or white reads better.
export const onAccent = (accent: string) => (contrast(accent, "#0b0f14") > contrast(accent, "#ffffff") ? "#0b0f14" : "#ffffff");

// Colours travel as --tp-* variables so the join form inside the sign-up section matches the theme.
export function themeStyle(theme: Theme, accentInput: string): { style: CSSProperties; accent: string; ink: string } {
  const accent = readableAccent(accentInput, theme.bg).value;
  const ink = onAccent(accent);
  const style = {
    "--tp-bg": theme.bg, "--tp-surface": theme.surface, "--tp-ink": theme.ink, "--tp-muted": theme.muted, "--tp-line": theme.line,
    "--tp-accent": accent, "--tp-on-accent": ink, "--tp-radius": theme.radius, "--tp-field-radius": theme.radius === "0px" ? "0px" : "10px",
    "--tp-pill": theme.radius === "0px" ? "0px" : "999px", background: theme.bg, color: theme.ink, fontFamily: theme.body,
  } as CSSProperties;
  return { style, accent, ink };
}
// Scoped resets: the app's base styles colour every heading and whiten every button.
// :where keeps them as weak as the base rules they undo, so utility classes still win.
export const TP_RESET = ":where(.tp) :is(h1,h2,h3){color:inherit} :where(.tp) button{background:transparent;border:0}";
export const tpButton = "inline-flex min-h-11 items-center justify-center rounded-[var(--tp-pill)] bg-[var(--tp-accent)] px-5 text-sm font-semibold text-[var(--tp-on-accent)] transition-transform hover:-translate-y-px active:translate-y-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tp-accent)] disabled:opacity-60";
export const tpGhost = "inline-flex min-h-11 items-center justify-center rounded-[var(--tp-pill)] border border-[var(--tp-line)] px-5 text-sm font-semibold transition-transform hover:-translate-y-px active:translate-y-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tp-accent)]";

