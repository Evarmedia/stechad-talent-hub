import { useMemo, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Backdrop, PageButton, Picture, Section, type SectionProps } from "./PageParts";
import { PageBody, PageTitle } from "./PageText";
import { PageContext, partMark, textKey, useEditing, type PageEditing } from "./pageContext";
import { cardBox, cardColumns, edgesAfter, focalCss, formBox, heroLayout, hiddenOnPhones, isBand, lookAt, sectionPlace, wordsPlace } from "./sectionStyles";
import { CORNERS, TP_RESET, colorVars, luminance, pageLook } from "./themes";
import { roleMeta, type PublicPage } from "./api";
// Loaded with this page only, so the rest of STECHAD carries none of it.
import "./fonts.css";

// The organization's public talent page, drawn from its theme and its enabled sections, in order.
// The editor draws this same page and passes `edit` to make its sections and texts clickable.
function Heading({ section, look, as = "h2", className = "text-3xl font-semibold sm:text-4xl" }: SectionProps & { as?: "h1" | "h2"; className?: string }) {
  return <PageTitle at={textKey(section.id, "title")} as={as} id={`tp-${section.id}`} className={className} style={look.heading} text={section.title} rich={section.title_rich} />;
}
function Body({ section, look, className, style = look.muted, linkStyle = look.link }: SectionProps & { className: string; style?: CSSProperties; linkStyle?: CSSProperties }) {
  return <PageBody at={textKey(section.id, "body")} className={className} style={style} linkStyle={linkStyle} text={section.body} rich={section.body_rich} />;
}
function ItemTitle({ section, look, index, as = "h3", className, style = look.heading }: SectionProps & { index: number; as?: "h3" | "summary" | "div"; className: string; style?: CSSProperties }) {
  const item = section.items![index];
  return <PageTitle at={textKey(section.id, "title", index)} as={as} className={className} style={style} text={item.title} rich={item.title_rich} />;
}
function ItemText({ section, look, index, className, style }: SectionProps & { index: number; className: string; style?: CSSProperties }) {
  const item = section.items![index];
  return <PageBody at={textKey(section.id, "text", index)} className={className} style={style} linkStyle={look.link} text={item.text} rich={item.text_rich} literal />;
}

function Logo({ page, className }: { page: PublicPage; className: string }) {
  return page.content.logo_url
    ? <img src={page.content.logo_url} alt={page.organization.name} className={`tp-mark ${className} w-auto object-contain`} />
    : <p className={`tp-line ${className} flex items-center text-lg font-bold`}>{page.organization.name}</p>;
}
function Actions({ section, look, center }: SectionProps & { center?: boolean }) {
  // Where every list of roles is hidden, a button to it would lead nowhere.
  const roles = section.buttons?.secondary?.hidden ? [] : look.page.content.sections.filter((row) => row.type === "roles");
  return <div className={`tp-line mt-8 flex flex-wrap gap-3 ${center ? "justify-center" : ""}`}>
    <PageButton section={section} look={look} which="primary" href="#join">Join our talent pool</PageButton>
    {roles.length > 0 && <PageButton section={section} look={look} which="secondary" href="#roles" className={roles.every(hiddenOnPhones) ? "max-sm:hidden" : ""}>See open roles</PageButton>}
  </div>;
}

const HERO_TITLE = {
  band: "max-w-4xl text-4xl font-bold uppercase leading-[0.95] sm:text-6xl", stacked: "max-w-3xl text-5xl font-medium leading-[1.05] sm:text-6xl",
  split: "text-4xl font-semibold leading-tight sm:text-5xl", photo: "text-4xl font-semibold leading-tight sm:text-5xl", centered: "text-4xl font-semibold leading-tight sm:text-5xl",
} as const;
// The photo hero spans the section, so its picture's shape sets how tall it is. Phones keep the usual height.
const PHOTO_HEIGHT = { wide: "sm:min-h-[440px]", landscape: "sm:min-h-[600px]", square: "sm:min-h-[720px]", portrait: "sm:min-h-[840px]" };
function Hero({ section, look: outer }: SectionProps) {
  const edit = useEditing();
  const { page, theme, colors } = outer, layout = heroLayout(section, theme), look = lookAt(outer, wordsPlace(section, theme, colors));
  const title = <Heading section={section} look={look} as="h1" className={HERO_TITLE[theme.hero]} />;
  const lead = "mt-5 max-w-xl space-y-3 text-lg leading-relaxed";
  const image = section.image_url, alt = `${page.organization.name} at work`;
  // A logo made for a light page turns white on a dark background, and one made for a dark page black on a light one.
  const dark = (ground: string) => luminance(ground) < 0.2, ground = look.place.on.bg;
  const tone = isBand(section, theme) ? (colors.on_accent === "#ffffff" ? "brightness-0 invert" : "") : dark(ground) === dark(theme.bg) ? "" : dark(ground) ? "brightness-0 invert" : "brightness-0";
  const logo = (className: string) => <Logo page={page} className={page.content.logo_url ? `${className} ${tone}` : className} />;
  if (layout === "split") return <Section section={section} look={outer}><div className={`grid items-center gap-10 ${image ? "md:grid-cols-[1.1fr_1fr]" : ""}`}>
    <div>{logo("mb-8 h-9")}{title}<Body section={section} look={look} className={lead} /><Actions section={section} look={look} /></div>
    {image && <Picture section={section} alt={alt} className="aspect-[4/3]" radius={theme.radius} />}
  </div></Section>;
  if (layout === "stacked") return <Section section={section} look={outer}><div>
    {logo("mb-10 h-8")}{title}<Body section={section} look={look} className={lead} /><Actions section={section} look={look} />
    {image && <Picture section={section} alt={alt} className="mt-12 aspect-[21/9]" radius={theme.corners && theme.radius} spans />}
  </div></Section>;
  if (layout === "band") {
    // Until someone styles them, these texts keep the look the band always had.
    const plain = isBand(section, theme) && !section.style?.text_color;
    const quiet = !plain ? {} : theme.hero === "band" ? { style: { opacity: 0.85 }, linkStyle: {} } : { style: { color: theme.muted }, linkStyle: { color: colors.accent } };
    return <Section section={section} look={outer}><div>
      {logo("mb-8 h-9")}{title}<Body section={section} look={look} className={lead} {...quiet} /><Actions section={section} look={look} />
    </div></Section>;
  }
  if (layout === "photo") {
    const { shape, radius, focal, alt: words } = section.image_style ?? {}, corners = radius ? CORNERS[radius] : theme.radius;
    return <Section section={section} look={outer}><div className={`relative flex min-h-[480px] items-end overflow-hidden p-4 sm:p-6 ${shape ? PHOTO_HEIGHT[shape] : "sm:min-h-[520px]"}`} style={{ borderRadius: corners }}>
      <img src={image!} alt={words ?? alt} className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: focalCss(focal) }} {...partMark(edit, section.id, "image")} />
      <div className="relative w-full max-w-lg p-6 shadow-xl sm:w-auto" style={{ ...colorVars(look.place.on), background: theme.surface, color: look.place.on.ink, borderRadius: `max(0px, ${corners} - 6px)` }}>
        {logo("mb-4 h-7")}{title}<Body section={section} look={look} className="mt-3 space-y-2" />
        <div className="mt-5"><PageButton section={section} look={look} which="primary" href="#join">Join our talent pool</PageButton></div>
      </div>
    </div></Section>;
  }
  return <Section section={section} look={outer}><div className="tp-line text-center">
    <div className="tp-line flex justify-center">{logo("mb-8 h-9")}</div>
    <div className="mx-auto max-w-3xl">{title}</div><div className="tp-line flex justify-center"><Body section={section} look={look} className={lead} /></div><Actions section={section} look={look} center />
    {image && <Picture section={section} alt={alt} className="mx-auto mt-12 aspect-[21/9] opacity-90" radius={theme.radius} spans />}
  </div></Section>;
}

const COLUMNS = { 1: "", 2: "sm:grid-cols-2", 3: "sm:grid-cols-2 md:grid-cols-3", 4: "sm:grid-cols-2 md:grid-cols-4" };
const columnsOf = ({ section, look }: SectionProps) => section.cards?.columns ?? cardColumns(section, look.theme);
function Card({ section, look: outer, index }: SectionProps & { index: number }) {
  const { theme, colors } = outer, { place, boxed, style, rule } = cardBox(section, index, theme, colors), look = lookAt(outer, place);
  if (theme.cards === "lines") return <div className={`grid grid-cols-[3rem_1fr] gap-4 ${boxed ? "p-6" : "py-6"}`} style={{ ...style, ...(rule ? { borderTop: rule } : {}) }}>
    <span className="text-sm tabular-nums" style={{ ...look.link, fontFamily: theme.heading }}>{String(index + 1).padStart(2, "0")}</span>
    <div><ItemTitle section={section} look={look} index={index} className="text-lg font-semibold" /><ItemText section={section} look={look} index={index} className="mt-1" style={look.muted} /></div>
  </div>;
  if (theme.cards === "blocks") {
    const styled = section.style?.background || section.style?.text_color || section.cards?.background || section.cards?.text_color;
    return <div className="p-6" style={style}><ItemTitle section={section} look={look} index={index} className="text-xl font-bold" />
      <ItemText section={section} look={index === 0 && !styled ? { ...look, link: {} } : look} index={index} className="mt-2" style={styled ? look.muted : { opacity: 0.8 }} /></div>;
  }
  return <div className="p-6" style={style}>
    <ItemTitle section={section} look={look} index={index} className="font-semibold" /><ItemText section={section} look={look} index={index} className="mt-2 text-sm leading-relaxed" style={look.muted} />
  </div>;
}
function Why({ section, look }: SectionProps) {
  const edit = useEditing();
  return <Section section={section} look={look}><Heading section={section} look={look} />
    <div className={`mt-10 grid gap-4 ${COLUMNS[columnsOf({ section, look })]}`} {...partMark(edit, section.id, "cards")}>{(section.items || []).map((_, index) => <Card key={index} section={section} look={look} index={index} />)}</div>
  </Section>;
}

function Roles({ section, look }: SectionProps) {
  const { page, muted, link } = look, rule = { borderColor: look.place.on.line };
  const edit = useEditing();
  // A second list of the same roles takes the link when this one is hidden on phones.
  const linked = !hiddenOnPhones(section) || page.content.sections.every((row) => row.type !== "roles" || hiddenOnPhones(row));
  return <Section section={section} look={look} id={linked ? "roles" : undefined}><Heading section={section} look={look} />{page.roles.length
    ? <ul className="mt-8 divide-y border-y text-left" style={rule}>{page.roles.map((role) => <li key={role.job_id} style={rule}>
      <Link to={`/talent/${page.organization.slug}/jobs/${role.job_id}`} tabIndex={edit ? -1 : undefined} className="group flex flex-wrap items-center justify-between gap-3 py-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--tp-accent)]">
        <span><span className="block font-semibold">{role.title}</span>{roleMeta(role) && <span className="text-sm" style={muted}>{roleMeta(role)}</span>}</span>
        <span className="text-sm font-semibold transition-transform group-hover:translate-x-0.5" style={link}>View role →</span>
      </Link></li>)}</ul>
    : <p className="mt-6" style={muted}>No open roles right now. Join the talent pool to hear first when one opens.</p>}</Section>;
}

function How({ section, look: outer }: SectionProps) {
  const { theme, colors } = outer, edit = useEditing(), columns = section.cards?.columns;
  return <Section section={section} look={outer}><Heading section={section} look={outer} /><ol className={`mt-10 grid gap-6 ${columns ? COLUMNS[columns] : "sm:grid-cols-3"}`} {...partMark(edit, section.id, "cards")}>{(section.items || []).map((_, index) => {
    const { place, boxed, style } = cardBox(section, index, theme, colors), look = lookAt(outer, place);
    return <li key={index} className={boxed ? "p-6" : undefined} style={style}>
      <span className="tp-mark flex h-10 w-10 items-center justify-center text-sm font-bold" style={{ background: place.on.accent, color: place.on.on_accent, borderRadius: "var(--tp-pill)" }}>{index + 1}</span>
      <ItemTitle section={section} look={look} index={index} className="mt-4 font-semibold" /><ItemText section={section} look={look} index={index} className="mt-1 text-sm" style={look.muted} />
    </li>;
  })}</ol></Section>;
}

function Faq({ section, look: outer }: SectionProps) {
  const { theme, colors } = outer, edit = useEditing(), columns = columnsOf({ section, look: outer });
  // Several columns need the whole width, so the heading moves above them.
  const wide = columns > 1;
  return <Section section={section} look={outer}><div className={wide ? "space-y-8" : "grid gap-8 md:grid-cols-[1fr_2fr]"}><Heading section={section} look={outer} />
    <div className={wide ? `grid items-start gap-x-8 gap-y-4 ${COLUMNS[columns]}` : undefined} {...partMark(edit, section.id, "cards")}>{(section.items || []).map((_, index) => {
      const { place, boxed, style, rule } = cardBox(section, index, theme, colors), look = lookAt(outer, place);
      const box = { className: boxed ? `p-5 ${wide || !index ? "" : "mt-3"}` : "py-4", style: { ...style, ...(rule ? { borderBottom: rule } : {}) } };
      const answer = <ItemText section={section} look={look} index={index} className="mt-2 text-sm" style={look.muted} />;
      // In the editor every answer is open, and the question is a plain block: a summary would toggle on Space while typing.
      return edit
        ? <div key={index} {...box}><ItemTitle section={section} look={look} index={index} as="div" className="ml-[1.1em] list-item list-[disclosure-open] font-semibold" style={{}} />{answer}</div>
        : <details key={index} {...box} open={index === 0}><ItemTitle section={section} look={look} index={index} as="summary" className="cursor-pointer font-semibold" style={{}} />{answer}</details>;
    })}</div></div></Section>;
}

function TextImage({ section, look }: SectionProps) {
  return <Section section={section} look={look}><div className={`grid items-center gap-10 ${section.image_url ? "md:grid-cols-2" : ""}`}>
    <div className={section.image_side === "left" ? "md:order-last" : ""}><Heading section={section} look={look} /><Body section={section} look={look} className="mt-4 space-y-3 text-lg leading-relaxed" /></div>
    {section.image_url && <Picture section={section} alt="" className="aspect-[5/4]" radius={look.theme.radius} />}
  </div></Section>;
}

function About({ section, look }: SectionProps) {
  return <Section section={section} look={look}><div className="grid gap-6 md:grid-cols-[1fr_2fr]"><Heading section={section} look={look} /><Body section={section} look={look} className="space-y-4 text-lg leading-relaxed" /></div></Section>;
}

const FORM_WIDTH = { narrow: "max-w-md", normal: "max-w-lg", wide: "max-w-2xl", full: "" };
function Signup({ section, look: outer, form }: SectionProps & { form: ReactNode }) {
  const edit = useEditing(), { place, style } = formBox(section, outer.theme, outer.colors), look = lookAt(outer, place);
  return <Section section={section} look={outer} id="join"><div className={`mx-auto border p-6 sm:p-8 ${FORM_WIDTH[section.style?.width ?? "normal"]}`} style={style} {...partMark(edit, section.id, "form")}>
    <Heading section={section} look={look} /><Body section={section} look={look} className="mt-1 space-y-2 text-sm" /><div className="mt-6 text-left">{form}</div>
  </div></Section>;
}

const SECTIONS: Record<string, (props: SectionProps) => ReactNode> = { hero: Hero, about: About, why: Why, roles: Roles, how: How, faq: Faq, text_image: TextImage };
export default function PublicTalentPage({ page, signup, edit }: { page: PublicPage; signup: ReactNode; edit?: PageEditing }) {
  const { theme, colors, style } = pageLook(page.content), { sections } = page.content;
  // A heading font someone chose can be wider than the theme's, so a long word breaks rather than leave a phone's screen.
  const base = { page, theme, colors, heading: { fontFamily: theme.heading, letterSpacing: theme.tracking ?? (theme.key === "editorial" ? "-0.01em" : "-0.025em"), overflowWrap: theme.tracking ? "anywhere" as const : undefined } };
  const context = useMemo(() => ({ edit }), [edit]);
  const last = edgesAfter(sections), cut = Boolean(last.edge || last.phoneEdge);
  return <PageContext.Provider value={context}><div className="tp min-h-screen" style={style}><style>{TP_RESET}</style>
    <main>{sections.map((section, index) => {
      const look = { ...lookAt(base, sectionPlace(section, theme, colors)), ...edgesAfter(sections.slice(0, index)) };
      if (section.type === "signup") return <Signup key={section.id} section={section} look={look} form={signup} />;
      const Draw = SECTIONS[section.type];
      return Draw ? <Draw key={section.id} section={section} look={look} /> : null;
    })}</main>
    <footer className={`px-6 py-8 text-center text-xs ${cut ? "relative" : ""} ${last.phoneEdge ? "" : "max-sm:border-t"} ${last.edge ? "" : "sm:border-t"}`} style={{ borderColor: theme.line, color: theme.muted }}>
      {cut && <Backdrop fill={theme.bg} {...last} />}<span className={cut ? "relative" : undefined}>{page.organization.name} · Talent pool powered by STECHAD</span></footer>
  </div></PageContext.Provider>;
}
