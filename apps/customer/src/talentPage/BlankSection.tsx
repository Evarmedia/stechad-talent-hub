import { Suspense, lazy, type CSSProperties, type ReactNode } from "react";
import { ButtonLink, Picture, Section, VideoFrame, type SectionProps } from "./PageParts";
import { PageBody, PageTitle } from "./PageText";
import { LAYOUTS, columnBox, headingTags, hrefOf, isIcon, showsOnPhones, type BlankElement, type BlankRow, type ElementOf } from "./blank";
import { insideMark, textKey, useEditing } from "./pageContext";
import type { Align } from "./richDoc";
import { lookAt, placeOn, sideCss, type Look } from "./sectionStyles";
import { BUTTON_CORNERS, CORNERS, colorHex, colorVars } from "./themes";

// Loaded only by a page that shows an icon. Without the file the page is whole, just without its icons.
const PageIcon = lazy(() => import("./icons").catch(() => ({ default: () => null })));

const GAPS = { none: "gap-0", small: "gap-4", normal: "gap-8", large: "gap-10 sm:gap-16" };
const SIT = { top: "justify-start", middle: "justify-center", bottom: "justify-end" };
const SPACES = { s: "h-2", m: "h-6", l: "h-10 sm:h-14", xl: "h-16 sm:h-24" };
const ICON_SIZES = { s: 24, m: 32, l: 44, xl: 60, "2xl": 80 };
const line = (align?: Align) => ({ className: "tp-line flex", style: { justifyContent: align === "center" ? align : align === "right" ? "flex-end" : undefined } });

function Icon({ element: { icon, size = "m", color, shape, background, align }, look }: { element: ElementOf<"icon">; look: Look }) {
  const { theme, colors } = look, tile = background && colorHex(background, colors), px = ICON_SIZES[size], box = tile ? Math.round(px * 1.75) : px;
  return <div {...line(align)}><span aria-hidden className="flex shrink-0 items-center justify-center" style={{ width: box, height: box, background: tile, color: color ? colorHex(color, colors) : (tile ? placeOn([tile], colors) : look.place).on.accent, borderRadius: tile && (shape ? { ...CORNERS, round: BUTTON_CORNERS.round }[shape] : theme.radius) }}>
    <Suspense fallback={null}>{isIcon(icon) && <PageIcon name={icon} size={px} />}</Suspense></span></div>;
}

// `share` is how much of the row the element's column has: text is larger and pictures are wider where there is room.
function Drawn({ section, element, look, share, as, id }: SectionProps & { element: BlankElement; share: number; as?: "h2" | "h3"; id?: string }) {
  const edit = useEditing();
  switch (element.type) {
    case "heading": return <PageTitle at={textKey(section.id, "title", element.id)} as={as} id={id} className={element.level === "small" ? "text-xl font-semibold" : `text-3xl font-semibold ${share < 0.5 ? "" : "sm:text-4xl"}`} style={look.heading} text={element.title ?? ""} rich={element.title_rich} />;
    case "text": return <PageBody at={textKey(section.id, "text", element.id)} className={`space-y-3 leading-relaxed ${share < 0.5 ? "" : "text-lg"} ${share === 1 ? "max-w-3xl" : ""}`} style={look.muted} linkStyle={look.link} text={element.text} rich={element.text_rich} asks />;
    case "picture": return element.image_url ? <Picture section={element} alt="" className={`tp-mark ${share === 1 ? "aspect-[21/9]" : "aspect-[4/3]"} ${element.align === "center" ? "mx-auto" : element.align === "right" ? "ml-auto" : ""}`} radius={look.theme.radius} spans /> : null;
    case "video": return <VideoFrame video={element} look={look} chosen className="" />;
    case "icon": return <Icon element={element} look={look} />;
    case "divider": return <hr className="tp-mark my-2 border-0" style={{ borderTop: `${element.weight === "thick" ? 3 : 1}px solid ${element.color ? colorHex(element.color, look.colors) : look.place.on.line}`, width: element.width === "short" ? 80 : undefined, ...sideCss(element.align) }} />;
    case "spacer": return <div className={SPACES[element.size]} />;
    case "button": {
      const { label, target, align, ...button } = element, out = target?.kind === "url" ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {};
      return <div {...line(align)}><ButtonLink button={button} look={look} href={hrefOf(target)} {...out} className="py-2 text-center">{label || (edit && <span className="opacity-60">{edit.hint(textKey(section.id, "title", element.id))}</span>)}</ButtonLink></div>;
    }
  }
}

function Row({ section, look: outer, row, headings }: SectionProps & { row: BlankRow; headings: ReturnType<typeof headingTags> }) {
  const edit = useEditing(), { theme, colors } = outer, frame = (part: object, drawn?: ReactNode) => (edit?.frame ? edit.frame({ section, row, ...part }, drawn) : drawn);
  const shares = LAYOUTS[row.layout], whole = shares.reduce((sum, share) => sum + share, 0);
  // What phones hide leaves no gap there, and in twos an odd last column takes the whole line. The editor shows what it hides.
  const hidden = row.columns.map(({ elements }) => !edit && !showsOnPhones(elements)), left = row.columns.filter((_, index) => !hidden[index]), odd = left.length % 2 ? left[left.length - 1] : undefined;
  return <div className={`grid grid-cols-1 ${GAPS[row.gap ?? "normal"]} ${row.phone === "side_by_side" ? "max-sm:grid-cols-2" : ""} ${row.layout === "four" ? "sm:grid-cols-2 md:[grid-template-columns:var(--tp-columns)]" : "sm:[grid-template-columns:var(--tp-columns)]"} ${left.length ? "" : "max-sm:hidden"} ${edit ? "relative" : ""}`}
    style={{ "--tp-columns": shares.map((share) => `minmax(0,${share}fr)`).join(" ") } as CSSProperties} {...insideMark(edit, section.id, row.id)}>
    {row.columns.map((column, index) => {
      const { place, boxed, style } = columnBox(section, column, theme, colors), look = lookAt(outer, place), share = shares[index] / whole;
      return <div key={column.id} data-column={edit ? column.id : undefined} className={`flex min-w-0 flex-col gap-4 break-words ${SIT[row.align ?? "top"]} ${boxed ? `p-6 ${share < 0.5 ? "" : "sm:p-8"}` : ""} ${row.phone === "side_by_side" && column === odd ? "max-sm:col-span-2" : ""} ${row.phone === "right_first" && index === row.columns.length - 1 ? "max-sm:order-first" : ""} ${hidden[index] ? "max-sm:hidden" : ""} ${edit ? "relative" : ""}`}
        style={boxed ? { ...colorVars(place.on), ...style } : style} {...insideMark(edit, section.id, column.id)}>
        {column.elements.map((element, at) => <div key={element.id} data-element={edit ? element.id : undefined} className={`min-w-0 ${at && ["button", "picture", "video"].includes(element.type) ? "mt-2" : ""} ${edit ? "relative" : element.phone_hidden ? "max-sm:hidden" : ""}`} {...insideMark(edit, section.id, element.id)}>
          {frame({ column, element }, <Drawn section={section} element={element} look={look} share={share} as={headings.tags[element.id]} id={element.id === headings.title ? `tp-${section.id}` : undefined} />)}</div>)}
        {frame({ column })}
      </div>;
    })}
    {frame({})}
  </div>;
}

// A section built in the editor. Visitors get it without what is unfinished (shownSections); the editor draws all of it.
export default function BlankSection({ section, look }: SectionProps) {
  const edit = useEditing(), headings = headingTags(section.rows);
  return <Section section={section} look={look} titled={Boolean(headings.title)}><div className="flex flex-col gap-10 sm:gap-12">
    {section.rows?.map((row) => <Row key={row.id} section={section} look={look} row={row} headings={headings} />)}</div>{edit?.frame?.({ section })}</Section>;
}
