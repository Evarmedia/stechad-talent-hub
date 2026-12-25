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

const animation = [option("none" as const, "None", picture(solid(5, 4, 18, 12))), option("fade" as const, "Subtle fade", picture(<path d="M7 4V16" strokeWidth="4" opacity=".2" />, <path d="M14 4V16" strokeWidth="4" opacity=".5" />, <path d="M21 4V16" strokeWidth="4" />)),
  option("slide" as const, "Slide up", picture(<rect x="5" y="10" width="18" height="8" rx="1" opacity=".45" />, <path d="M14 14V3M9.5 7.5L14 3L18.5 7.5" strokeWidth="2" />))];
export const choices = {
  animation, sectionAnimation: [option("theme" as const, "As the page", picture(frame, <path d="M7 7H21M7 11H17" opacity=".45" />)), ...animation],
  // Phone text sizes are the steps of the text toolbar.
  phoneSize: ([["s", 11], ["m", 13], ["l", 15], ["xl", 18], ["2xl", 21]] as const).map(([value, fontSize]) => option(value, value.toUpperCase(), letters({ fontSize }))),
  phoneAlign: ([["theme", "Same", "M4 5H24M7 10H21M4 15H16"], ["left", "Left", "M4 5H24M4 10H18M4 15H22"], ["center", "Centre", "M4 5H24M7 10H21M5 15H23"], ["right", "Right", "M4 5H24M10 10H24M6 15H24"]] as const).map(([value, label, path]) => option(value, label, picture(<path d={path} opacity={value === "theme" ? 0.45 : 1} strokeDasharray={value === "theme" ? "2 2" : undefined} />))),
  size: ([["s", "Small", 13], ["m", "Normal", 16], ["l", "Large", 19]] as const).map(([value, label, fontSize]) => option(value, label, letters({ fontSize }))),
  corners: [option("square" as const, "Square", corner("M8 17V4H22")), option("soft" as const, "Soft", corner("M8 17V8Q8 4 12 4H22")), option("round" as const, "Round", corner("M8 17V16Q8 4 20 4H22"))],
  spacing: ([["none", "None", 16], ["compact", "Compact", 11], ["normal", "Normal", 7], ["roomy", "Roomy", 3]] as const).map(([value, label, height]) => option(value, label, picture(frame, solid(4, 10 - height / 2, 20, height)))),
  width: ([["narrow", "Narrow", 8], ["normal", "Normal", 14], ["wide", "Wide", 20], ["full", "Full", 26]] as const).map(([value, label, width]) => option(value, label, picture(frame, solid(14 - width / 2, 6, width, 8)))),
  divider: ([["none", "None", "M1 1H27V10H1Z"], ["line", "Line", "M1 1H27V10H1Z"], ["slant", "Slant", "M1 1H27V6L1 14Z"], ["curve", "Curve", "M1 1H27V7Q14 17 1 7Z"]] as const).map(([value, label, path]) => option(value, label, picture(frame, <path d={path} fill="currentColor" stroke="none" opacity=".45" />, value === "line" && <path d="M1 10H27" strokeWidth="2" />))),
  shape: ([["landscape", "Landscape", 20, 15], ["square", "Square", 16, 16], ["portrait", "Portrait", 12, 16], ["wide", "Wide", 26, 11]] as const).map(([value, label, width, height]) => option(value, label, picture(<rect x={14 - width / 2} y={10 - height / 2} width={width} height={height} rx="1" />))),
  // A video's own shape comes first: none of the others is 16:9.
  videoShape: [option("theme" as const, "Video", picture(<rect x="3" y="4" width="22" height="12.4" rx="1" />, <path d="M12 7.2V13.2L17 10.2Z" fill="currentColor" stroke="none" />))],
  variant: [option("filled" as const, "Filled", picture(solid(1, 4, 26, 12, 6))), option("outline" as const, "Outline", picture(<rect x="1" y="4" width="26" height="12" rx="6" />)), option("text" as const, "Text", picture(solid(5, 8, 18, 3), <path d="M5 14H23" strokeWidth="1" />))],
  border: ([["none", "None", 0], ["line", "Line", 1], ["strong", "Strong", 3]] as const).map(([value, label, width]) => option(value, label, picture(<rect x="4" y="3" width="20" height="14" rx="2" fill="currentColor" fillOpacity=".12" stroke={width ? "currentColor" : "none"} strokeWidth={width} />))),
  shadow: ([["none", "None", 0], ["soft", "Soft", 0.25], ["strong", "Strong", 0.6]] as const).map(([value, label, opacity]) => option(value, label, picture(<rect x="7" y="6" width="19" height="13" rx="2" fill="currentColor" stroke="none" opacity={opacity} />, <rect x="3" y="2" width="19" height="13" rx="2" fill="#fff" strokeWidth="1" />))),
  columns: ([1, 2, 3, 4] as const).map((count) => option(count, String(count), picture(...Array.from({ length: count }, (_, n) => solid(1 + n * 28 / count, 3, 28 / count - 2, 14))))),
  side: [option("left" as const, "Left", picture(frame, solid(3, 4, 10, 12), <path d="M16 7H24M16 11H22" />)), option("right" as const, "Right", picture(frame, solid(15, 4, 10, 12), <path d="M4 7H12M4 11H10" />))],
};
