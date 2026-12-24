import type { ReactNode } from "react";
import { partMark, useEditing } from "./pageContext";
import { EDGE, backgroundCss, buttonBox, edgeClip, edgeOf, focalCss, type ButtonKey, type Edge, type Look } from "./sectionStyles";
import { CORNERS, colorVars, tpButton, tpGhost, tpTextButton } from "./themes";
import type { PageSection } from "./api";

// The parts every section type is built from: its frame, pictures and buttons, each with its own style options.
export type SectionProps = { section: PageSection; look: Look };

const SECTION_NAMES: Record<string, string> = { hero: "Hero", about: "About us", why: "Why work with us", roles: "Open roles", how: "How it works", faq: "Questions", text_image: "Text and image", signup: "Sign-up" };
const SPACING = { none: "", compact: "py-8 sm:py-10", normal: "py-16 sm:py-20", roomy: "py-24 sm:py-32" };
const WIDTH = { narrow: "max-w-3xl", normal: "max-w-5xl", wide: "max-w-6xl", full: "" };

// Fills a section behind its content, reaching up into the one above when that one ends in a slant or curve.
export function Backdrop({ fill, edge, children }: { fill: string; edge?: Edge; children?: ReactNode }) {
  return <div aria-hidden className="absolute inset-x-0 bottom-0 overflow-hidden" style={{ top: edge ? -EDGE : 0, background: fill, clipPath: edge && edgeClip(edge) }}>{children}</div>;
}

export function Section({ section, look, id, children }: SectionProps & { id?: string; children: ReactNode }) {
  const edit = useEditing();
  const { colors, place, edge } = look, { background, spacing = "normal", width = "normal", divider } = section.style ?? {};
  const picked = edit?.picked === section.id, image = background?.kind === "image" ? background : null, layered = Boolean(image || edge);
  const fill = background ? backgroundCss(background, colors) : place.behind[0];
  return <section id={edit ? undefined : id} aria-labelledby={`tp-${section.id}`} data-section={section.id} className={edit ? "group relative cursor-pointer" : layered || divider === "line" ? "relative" : undefined}
    style={{ ...colorVars(place.on), color: place.on.ink, background: layered ? undefined : fill, paddingBottom: edgeOf(section) && EDGE }} onClick={edit ? (event) => edit.onSectionClick(section.id, event) : undefined}>
    {layered && <Backdrop fill={fill} edge={edge}>{image?.image_url && <>
      <img src={image.image_url} alt="" loading="lazy" className="h-full w-full object-cover" style={{ objectPosition: focalCss(image.focal) }} />
      <span className="absolute inset-0" style={{ background: fill, opacity: image.overlay_opacity / 100 }} /></>}</Backdrop>}
    {divider === "line" && <span aria-hidden className="absolute inset-x-0 bottom-0 h-px" style={{ background: place.on.line }} />}
    {edit && <span aria-hidden className={`pointer-events-none absolute inset-0 z-10 border-4 ${picked ? "border-[#2563eb] shadow-[inset_0_0_0_3px_#fff]" : "border-transparent group-hover:border-[#93c5fd]"}`} />}
    {picked && !edit.typing && <span aria-hidden className="absolute left-4 top-4 z-20 rounded-md bg-[#2563eb] px-3 py-1 text-lg font-semibold text-white">{SECTION_NAMES[section.type]}</span>}
    <div className={`mx-auto px-6 ${WIDTH[width]} ${SPACING[spacing]} ${layered ? "relative" : ""}`}>{children}</div>
  </section>;
}

const SHAPES = { landscape: "4 / 3", square: "1", portrait: "3 / 4", wide: "21 / 9" };
// Where a picture spans the section, a tall shape gets narrower rather than taller than the screen.
const SPAN_WIDTH = { landscape: undefined, square: 640, portrait: 480, wide: undefined };
export function Picture({ section, alt, className, radius, spans }: { section: PageSection; alt: string; className: string; radius?: string; spans?: boolean }) {
  const edit = useEditing(), { shape, radius: corners, focal, alt: words } = section.image_style ?? {};
  return <img src={section.image_url!} alt={words ?? alt} className={`w-full object-cover ${className}`} {...partMark(edit, section.id, "image")}
    style={{ borderRadius: corners ? CORNERS[corners] : radius, objectPosition: focalCss(focal), aspectRatio: shape && SHAPES[shape], maxWidth: shape && spans ? SPAN_WIDTH[shape] : undefined }} />;
}

export function PageButton({ section, look, which, href, children }: SectionProps & { which: ButtonKey; href: string; children: string }) {
  const edit = useEditing(), button = section.buttons?.[which];
  const { variant, style } = buttonBox(button, which, look.place, look.colors);
  return <a href={href} tabIndex={edit ? -1 : undefined} className={{ filled: tpButton, outline: tpGhost, text: tpTextButton }[variant]} style={style} {...partMark(edit, section.id, which)}>{button?.label ?? children}</a>;
}
