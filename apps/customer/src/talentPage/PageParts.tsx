import type { MouseEvent, ReactNode } from "react";
import { partMark, useEditing } from "./pageContext";
import { useReveal } from "./reveal";
import { EDGE, backgroundCss, buttonBox, edgeClip, edgeOf, focalCss, type ButtonKey, type Edge, type Look } from "./sectionStyles";
import { CORNERS, PHONE_SIZES, colorVars, tpButton, tpGhost, tpTextButton } from "./themes";
import type { PageSection } from "./api";

// The parts every section type is built from: its frame, pictures and buttons, each with its own style options.
export type SectionProps = { section: PageSection; look: Look };

const SECTION_NAMES: Record<string, string> = { hero: "Hero", about: "About us", why: "Why work with us", roles: "Open roles", how: "How it works", faq: "Questions", text_image: "Text and image", signup: "Sign-up" };
// On phones and from 640px up.
const SPACING = { none: ["", "sm:py-0"], compact: ["py-8", "sm:py-10"], normal: ["py-16", "sm:py-20"], roomy: ["py-24", "sm:py-32"] };
const WIDTH = { narrow: "max-w-3xl", normal: "max-w-5xl", wide: "max-w-6xl", full: "" };

// Fills a section behind its content, reaching up into the one above when that one ends in a slant or curve. When a
// section between them is hidden on phones, a different one is above there.
export function Backdrop({ fill, edge, phoneEdge, children }: { fill: string; edge?: Edge; phoneEdge?: Edge; children?: ReactNode }) {
  const layer = (edge?: Edge, only = "") => <div aria-hidden className={`absolute inset-x-0 bottom-0 overflow-hidden ${only}`} style={{ top: edge ? -EDGE : 0, background: fill, clipPath: edge && edgeClip(edge) }}>{children}</div>;
  return edge === phoneEdge ? layer(edge) : <>{layer(edge, "max-sm:hidden")}{layer(phoneEdge, "sm:hidden")}</>;
}

export function Section({ section, look, id, children }: SectionProps & { id?: string; children: ReactNode }) {
  const edit = useEditing();
  const { colors, place, edge, phoneEdge } = look, { background, spacing = "normal", width = "normal", divider, animation = look.page.content.page_style?.animation, phone } = section.style ?? {};
  const picked = edit?.picked === section.id, image = background?.kind === "image" ? background : null, layered = Boolean(image || edge || phoneEdge);
  const fill = background ? backgroundCss(background, colors) : place.behind[0], content = useReveal(edit ? "none" : animation);
  const onClick = edit && ((event: MouseEvent<HTMLElement>) => edit.onSectionClick(section.id, event));
  return <><section id={edit ? undefined : id} aria-labelledby={`tp-${section.id}`} data-section={section.id} data-phone-align={phone?.align} className={`${edit ? "group relative cursor-pointer" : layered || divider === "line" ? "relative" : ""} ${phone?.hidden ? "max-sm:hidden" : ""}`}
    style={{ ...colorVars(place.on), ...(phone?.size ? { "--tp-phone": PHONE_SIZES[phone.size] } : {}), color: place.on.ink, background: layered ? undefined : fill, paddingBottom: edgeOf(section) && EDGE }} onClick={onClick}>
    {layered && <Backdrop fill={fill} edge={edge} phoneEdge={phoneEdge}>{image?.image_url && <>
      <img src={image.image_url} alt="" loading="lazy" className="h-full w-full object-cover" style={{ objectPosition: focalCss(image.focal) }} />
      <span className="absolute inset-0" style={{ background: fill, opacity: image.overlay_opacity / 100 }} /></>}</Backdrop>}
    {divider === "line" && <span aria-hidden className="absolute inset-x-0 bottom-0 h-px" style={{ background: place.on.line }} />}
    {edit && <span aria-hidden className={`pointer-events-none absolute inset-0 z-10 border-4 max-sm:border-2 ${picked ? "border-[#2563eb] shadow-[inset_0_0_0_3px_#fff]" : "border-transparent group-hover:border-[#93c5fd]"}`} />}
    {picked && !edit.typing && <span aria-hidden className="absolute left-4 top-4 z-20 rounded-md bg-[#2563eb] px-3 py-1 text-lg font-semibold text-white max-sm:left-2 max-sm:top-2 max-sm:px-2 max-sm:py-0.5 max-sm:!text-xs">{SECTION_NAMES[section.type]}</span>}
    <div ref={content} data-content={edit ? "" : undefined} className={`mx-auto px-6 ${WIDTH[width]} ${SPACING[phone?.spacing ?? spacing][0]} ${SPACING[spacing][1]} ${layered ? "relative" : ""}`}>{children}</div>
  </section>
    {/* In the editor's phone preview a hidden section leaves a strip that opens its phone options. */}
    {edit && phone?.hidden && <div data-section={section.id} data-part="phone" onClick={onClick} className={`relative z-10 cursor-pointer border-2 border-dashed bg-white px-4 py-3 text-center text-sm text-[#475569] !outline-none sm:hidden ${picked ? "border-[#2563eb]" : "border-[#94a3b8] hover:border-[#2563eb]"}`}><span className="font-semibold text-[#0f172a]">{section.title || SECTION_NAMES[section.type]}</span> is hidden on phones</div>}
  </>;
}

const SHAPES = { landscape: "4 / 3", square: "1", portrait: "3 / 4", wide: "21 / 9" };
// Where a picture spans the section, a tall shape gets narrower rather than taller than the screen.
const SPAN_WIDTH = { landscape: undefined, square: 640, portrait: 480, wide: undefined };
export function Picture({ section, alt, className, radius, spans }: { section: PageSection; alt: string; className: string; radius?: string; spans?: boolean }) {
  const edit = useEditing(), { shape, radius: corners, focal, alt: words } = section.image_style ?? {};
  return <img src={section.image_url!} alt={words ?? alt} className={`w-full object-cover ${className}`} {...partMark(edit, section.id, "image")}
    style={{ borderRadius: corners ? CORNERS[corners] : radius, objectPosition: focalCss(focal), aspectRatio: shape && SHAPES[shape], maxWidth: shape && spans ? SPAN_WIDTH[shape] : undefined }} />;
}

export function PageButton({ section, look, which, href, className = "", children }: SectionProps & { which: ButtonKey; href: string; className?: string; children: string }) {
  const edit = useEditing(), button = section.buttons?.[which];
  const { variant, style } = buttonBox(button, which, look.place, look.colors);
  return <a href={href} tabIndex={edit ? -1 : undefined} className={`${{ filled: tpButton, outline: tpGhost, text: tpTextButton }[variant]} ${className}`} style={style} {...partMark(edit, section.id, which)}>{button?.label ?? children}</a>;
}
