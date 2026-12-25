import { useState, type AnchorHTMLAttributes, type MouseEvent, type ReactNode, type SyntheticEvent } from "react";
import { anchorOf } from "./blank";
import { partMark, useEditing } from "./pageContext";
import { useReveal } from "./reveal";
import { EDGE, backgroundCss, buttonBox, edgeClip, edgeOf, focalCss, pictureBox, placeOn, type ButtonKey, type ButtonStyle, type Edge, type Look } from "./sectionStyles";
import { PHONE_SIZES, colorVars, tpButton, tpGhost, tpTextButton } from "./themes";
import type { PageSection } from "./api";
import { videoPlayer } from "./video";

// The parts every section type is built from: its frame, pictures and buttons, each with its own style options.
export type SectionProps = { section: PageSection; look: Look };

const SECTION_NAMES: Record<string, string> = { hero: "Hero", about: "About us", why: "Why work with us", roles: "Open roles", how: "How it works", faq: "Questions", text_image: "Text and image", signup: "Sign-up", stats: "Stats", testimonials: "Testimonials", logos: "Logos", gallery: "Gallery", video: "Video", cta: "Call to action", blank: "Blank section" };
// On phones and from 640px up.
const SPACING = { none: ["", "sm:py-0"], compact: ["py-8", "sm:py-10"], normal: ["py-16", "sm:py-20"], roomy: ["py-24", "sm:py-32"] };
const WIDTH = { narrow: "max-w-3xl", normal: "max-w-5xl", wide: "max-w-6xl", full: "" };

// Fills a section behind its content, reaching up into the one above when that one ends in a slant or curve. When a
// section between them is hidden on phones, a different one is above there.
export function Backdrop({ fill, edge, phoneEdge, children }: { fill: string; edge?: Edge; phoneEdge?: Edge; children?: ReactNode }) {
  const layer = (edge?: Edge, only = "") => <div aria-hidden className={`absolute inset-x-0 bottom-0 overflow-hidden ${only}`} style={{ top: edge ? -EDGE : 0, background: fill, clipPath: edge && edgeClip(edge) }}>{children}</div>;
  return edge === phoneEdge ? layer(edge) : <>{layer(edge, "max-sm:hidden")}{layer(phoneEdge, "sm:hidden")}</>;
}

// A blank section is named by its large heading when it has one (`titled`). Its editors see the name they gave it.
export function Section({ section, look, id, titled = section.type !== "blank", children }: SectionProps & { id?: string; titled?: boolean; children: ReactNode }) {
  const edit = useEditing();
  const { colors, place, edge, phoneEdge } = look, { background, spacing = "normal", width = "normal", divider, animation = look.page.content.page_style?.animation, phone } = section.style ?? {};
  const picked = edit?.picked === section.id, image = background?.kind === "image" ? background : null, layered = Boolean(image || edge || phoneEdge);
  const fill = background ? backgroundCss(background, colors) : place.behind[0], content = useReveal(section.id, edit ? "none" : animation);
  const onClick = edit && ((event: MouseEvent<HTMLElement>) => edit.onSectionClick(section.id, event));
  const name = section.type === "blank" && edit ? { "aria-label": section.name || SECTION_NAMES.blank } : { "aria-labelledby": titled ? `tp-${section.id}` : undefined };
  return <><section id={edit ? undefined : id} {...name} data-section={section.id} data-phone-align={phone?.align} className={`${edit ? "group relative cursor-pointer" : layered || divider === "line" ? "relative" : ""} ${phone?.hidden ? "max-sm:hidden" : ""}`}
    style={{ ...colorVars(place.on), ...(phone?.size ? { "--tp-phone": PHONE_SIZES[phone.size] } : {}), color: place.on.ink, background: layered ? undefined : fill, paddingBottom: edgeOf(section) && EDGE }} onClick={onClick}>
    {layered && <Backdrop fill={fill} edge={edge} phoneEdge={phoneEdge}>{image?.image_url && <>
      <img src={image.image_url} alt="" loading="lazy" className="h-full w-full object-cover" style={{ objectPosition: focalCss(image.focal) }} />
      <span className="absolute inset-0" style={{ background: fill, opacity: image.overlay_opacity / 100 }} /></>}</Backdrop>}
    {divider === "line" && <span aria-hidden className="absolute inset-x-0 bottom-0 h-px" style={{ background: place.on.line }} />}
    {edit && <span aria-hidden className={`pointer-events-none absolute inset-0 z-10 border-4 max-sm:border-2 ${picked ? "border-[#2563eb] shadow-[inset_0_0_0_3px_#fff]" : "border-transparent group-hover:border-[#93c5fd]"}`} />}
    {picked && !edit.typing && <span aria-hidden className="absolute left-4 top-4 z-20 rounded-md bg-[#2563eb] px-3 py-1 text-lg font-semibold text-white max-sm:left-2 max-sm:top-2 max-sm:px-2 max-sm:py-0.5 max-sm:!text-xs">{SECTION_NAMES[section.type]}</span>}
    <div ref={content} id={edit ? undefined : anchorOf(section.id)} data-content={edit ? "" : undefined} className={`mx-auto px-6 ${WIDTH[width]} ${SPACING[phone?.spacing ?? spacing][0]} ${SPACING[spacing][1]} ${layered ? "relative" : ""}`}>{children}</div>
  </section>
    {/* In the editor's phone preview a hidden section leaves a strip that opens its phone options. */}
    {edit && phone?.hidden && <div data-section={section.id} data-part="phone" onClick={onClick} className={`relative z-10 cursor-pointer border-2 border-dashed bg-white px-4 py-3 text-center text-sm text-[#475569] !outline-none sm:hidden ${picked ? "border-[#2563eb]" : "border-[#94a3b8] hover:border-[#2563eb]"}`}><span className="font-semibold text-[#0f172a]">{section.title || section.name || SECTION_NAMES[section.type]}</span> is hidden on phones</div>}
  </>;
}

type Pictured = Pick<PageSection, "id" | "image_url" | "image_style">;
export function Picture({ section, alt, className, radius, spans }: { section: Pictured; alt: string; className: string; radius?: string; spans?: boolean }) {
  const edit = useEditing(), { focal, alt: words } = section.image_style ?? {};
  return <img src={section.image_url!} alt={words ?? alt} className={`w-full object-cover ${className}`} {...partMark(edit, section.id, "image")}
    style={{ ...pictureBox(section, radius, spans), objectPosition: focalCss(focal) }} />;
}

export function PageButton({ section, look, which, href, className = "", children }: SectionProps & { which: ButtonKey; href: string; className?: string; children: string }) {
  const edit = useEditing(), button = section.buttons?.[which];
  return <ButtonLink button={button} which={which} look={look} href={href} className={className} {...partMark(edit, section.id, which)}>{button?.label ?? children}</ButtonLink>;
}
export function ButtonLink({ button, which = "primary", look, className = "", ...link }: AnchorHTMLAttributes<HTMLAnchorElement> & { button?: ButtonStyle; which?: ButtonKey; look: Look }) {
  const edit = useEditing(), { variant, style } = buttonBox(button, which, look.place, look.colors);
  return <a {...link} tabIndex={edit ? -1 : undefined} className={`${{ filled: tpButton, outline: tpGhost, text: tpTextButton }[variant]} ${className}`} style={style} />;
}

// Nothing is asked of YouTube or Vimeo until a visitor presses play. Focus then moves into the player that took the button's place.
const focusPlayer = (frame: HTMLIFrameElement | null) => frame?.focus({ preventScroll: true });
// The page that arrives in the frame starts without that focus, so it is handed over again, unless the visitor has moved on.
const refocusPlayer = ({ currentTarget: frame }: SyntheticEvent<HTMLIFrameElement>) => { if (document.activeElement === frame) { frame.blur(); focusPlayer(frame); } };
export function VideoFrame({ video, look, chosen, className }: { video: Pictured & { title?: string; video_url?: string }; look: Look; chosen: boolean; className: string }) {
  const edit = useEditing(), [playing, setPlaying] = useState(false), corners = look.theme.radius;
  // The plain cover is a surface of its own, like a card, with colours that read on it.
  const { on } = video.image_url ? look.place : placeOn([look.place.on.surface], look.colors, chosen);
  const face = <span className="flex flex-col items-center gap-3 text-sm font-semibold"><span className="flex h-16 w-16 items-center justify-center shadow-lg transition-transform group-hover/play:scale-105 group-focus-visible/play:shadow-[0_0_0_3px_#fff,0_0_0_6px_#0b0f14]" style={{ background: on.accent, color: on.on_accent, borderRadius: "var(--tp-pill)" }}>
    <svg aria-hidden viewBox="0 0 24 24" className="ml-1 h-7 w-7" fill="currentColor"><path d="M7 4.5v15l12-7.5z" /></svg></span>{!video.image_url && <span aria-hidden style={{ color: on.ink }}>Play video</span>}</span>;
  return <div className={`relative ${className} aspect-video w-full overflow-hidden`} style={pictureBox(video, corners, true)} {...(video.image_url ? {} : partMark(edit, video.id, "image"))}>
    {playing ? <iframe ref={focusPlayer} onLoad={refocusPlayer} src={videoPlayer(video.video_url)!} title={video.title || "Video"} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" className="h-full w-full border-0 bg-black" />
      : <>{video.image_url ? <Picture section={video} alt="" className="aspect-video" radius={corners} spans /> : <span className="absolute inset-0 border" style={{ background: on.bg, borderColor: on.line, borderRadius: "inherit" }} />}
        {edit ? <span className="pointer-events-none absolute inset-0 flex items-center justify-center">{face}</span>
          : <button type="button" aria-label={video.title ? `Play video: ${video.title}` : "Play video"} onClick={() => setPlaying(true)} className="group/play absolute inset-0 flex w-full items-center justify-center outline-none">{face}</button>}</>}
  </div>;
}
