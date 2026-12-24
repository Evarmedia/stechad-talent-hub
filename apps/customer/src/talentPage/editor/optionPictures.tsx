import type { CSSProperties, ReactNode } from "react";
import { FONTS, type Font, type Radius } from "../themes";

// The options people choose between, each drawn as a small picture of what it does.
export type Option<T> = { value: T; label: string; picture: ReactNode };
const picture = (...shapes: ReactNode[]) => <svg aria-hidden viewBox="0 0 28 20" className="h-5 w-7 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5">{shapes.map((shape, n) => <g key={n}>{shape}</g>)}</svg>;
const frame = <rect x="1" y="1" width="26" height="18" rx="2" opacity=".45" />;
const solid = (x: number, y: number, width: number, height: number, rx = 1) => <rect x={x} y={y} width={width} height={height} rx={rx} fill="currentColor" stroke="none" />;
const corner = (path: string) => picture(<path d={path} strokeWidth="2" />);
const option = <T,>(value: T, label: string, picture: ReactNode): Option<T> => ({ value, label, picture });

// The option a theme's own corners are closest to.
export const cornersOf = (radius: string): Radius => (parseFloat(radius) === 0 ? "square" : parseFloat(radius) < 18 ? "soft" : "round");
const letters = (style: CSSProperties) => <span aria-hidden className="flex h-5 items-center leading-none text-text-main" style={style}>Ag</span>;
// Page-wide choices start with the theme's own, which can be a value none of the others has.
export const fontChoices = (theme: string, weight: number): Option<Font | "theme">[] => [option("theme" as const, "Theme", letters({ fontFamily: theme, fontWeight: weight, fontSize: 18 })),
  ...(Object.keys(FONTS) as Font[]).map((font) => option(font, FONTS[font].name, letters({ fontFamily: FONTS[font].css, fontWeight: weight, fontSize: 18 })))];
export const cornerChoices = (theme: string): Option<Radius | "theme">[] => [option("theme" as const, "Theme", choices.corners.find(({ value }) => value === cornersOf(theme))!.picture), ...choices.corners];

export const choices = {
  size: ([["s", "Small", 13], ["m", "Normal", 16], ["l", "Large", 19]] as const).map(([value, label, fontSize]) => option(value, label, letters({ fontSize }))),
  corners: [option("square" as const, "Square", corner("M8 17V4H22")), option("soft" as const, "Soft", corner("M8 17V8Q8 4 12 4H22")), option("round" as const, "Round", corner("M8 17V16Q8 4 20 4H22"))],
  spacing: ([["none", "None", 16], ["compact", "Compact", 11], ["normal", "Normal", 7], ["roomy", "Roomy", 3]] as const).map(([value, label, height]) => option(value, label, picture(frame, solid(4, 10 - height / 2, 20, height)))),
  width: ([["narrow", "Narrow", 8], ["normal", "Normal", 14], ["wide", "Wide", 20], ["full", "Full", 26]] as const).map(([value, label, width]) => option(value, label, picture(frame, solid(14 - width / 2, 6, width, 8)))),
  divider: ([["none", "None", "M1 1H27V10H1Z"], ["line", "Line", "M1 1H27V10H1Z"], ["slant", "Slant", "M1 1H27V6L1 14Z"], ["curve", "Curve", "M1 1H27V7Q14 17 1 7Z"]] as const).map(([value, label, path]) => option(value, label, picture(frame, <path d={path} fill="currentColor" stroke="none" opacity=".45" />, value === "line" && <path d="M1 10H27" strokeWidth="2" />))),
  shape: ([["landscape", "Landscape", 20, 15], ["square", "Square", 16, 16], ["portrait", "Portrait", 12, 16], ["wide", "Wide", 26, 11]] as const).map(([value, label, width, height]) => option(value, label, picture(<rect x={14 - width / 2} y={10 - height / 2} width={width} height={height} rx="1" />))),
  variant: [option("filled" as const, "Filled", picture(solid(1, 4, 26, 12, 6))), option("outline" as const, "Outline", picture(<rect x="1" y="4" width="26" height="12" rx="6" />)), option("text" as const, "Text", picture(solid(5, 8, 18, 3), <path d="M5 14H23" strokeWidth="1" />))],
  border: ([["none", "None", 0], ["line", "Line", 1], ["strong", "Strong", 3]] as const).map(([value, label, width]) => option(value, label, picture(<rect x="4" y="3" width="20" height="14" rx="2" fill="currentColor" fillOpacity=".12" stroke={width ? "currentColor" : "none"} strokeWidth={width} />))),
  shadow: ([["none", "None", 0], ["soft", "Soft", 0.25], ["strong", "Strong", 0.6]] as const).map(([value, label, opacity]) => option(value, label, picture(<rect x="7" y="6" width="19" height="13" rx="2" fill="currentColor" stroke="none" opacity={opacity} />, <rect x="3" y="2" width="19" height="13" rx="2" fill="#fff" strokeWidth="1" />))),
  columns: ([1, 2, 3, 4] as const).map((count) => option(count, String(count), picture(...Array.from({ length: count }, (_, n) => solid(1 + n * 28 / count, 3, 28 / count - 2, 14))))),
  side: [option("left" as const, "Left", picture(frame, solid(3, 4, 10, 12), <path d="M16 7H24M16 11H22" />)), option("right" as const, "Right", picture(frame, solid(15, 4, 10, 12), <path d="M4 7H12M4 11H10" />))],
};
