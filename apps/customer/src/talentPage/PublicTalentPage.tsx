import { useContext, useMemo, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { PageBody, PageTitle } from "./PageText";
import { PageContext, textKey, type PageEditing } from "./pageContext";
import { TP_RESET, themeFor, themeStyle, tpButton, tpGhost, type Theme } from "./themes";
import { roleMeta, type PageSection, type PublicPage } from "./api";

// The organization's public talent page, drawn from its theme and its enabled sections, in order.
// The editor draws this same page and passes `edit` to make its sections and texts clickable.
type Look = { page: PublicPage; theme: Theme; accent: string; ink: string; heading: CSSProperties; muted: CSSProperties; link: CSSProperties };
type SectionProps = { section: PageSection; look: Look };

const SECTION_NAMES: Record<string, string> = { hero: "Hero", about: "About us", why: "Why work with us", roles: "Open roles", how: "How it works", faq: "Questions", text_image: "Text and image", signup: "Sign-up" };
const useEditing = () => useContext(PageContext)?.edit;

function Section({ section, style, id, children }: { section: PageSection; style?: CSSProperties; id?: string; children: ReactNode }) {
  const edit = useEditing();
  const picked = edit?.picked === section.id;
  return <section id={edit ? undefined : id} aria-labelledby={`tp-${section.id}`} data-section={section.id} className={edit ? "group relative cursor-pointer" : undefined} style={style} onClick={edit ? (event) => edit.onSectionClick(section.id, event) : undefined}>
    {edit && <span aria-hidden className={`pointer-events-none absolute inset-0 z-10 border-4 ${picked ? "border-[#2563eb] shadow-[inset_0_0_0_3px_#fff]" : "border-transparent group-hover:border-[#93c5fd]"}`} />}
    {picked && <span aria-hidden className="absolute left-4 top-4 z-20 rounded-md bg-[#2563eb] px-3 py-1 text-lg font-semibold text-white">{SECTION_NAMES[section.type]}</span>}
    <div className="mx-auto max-w-5xl px-6 py-16 sm:py-20">{children}</div>
  </section>;
}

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

function Logo({ page, className, invert }: { page: PublicPage; className: string; invert?: boolean }) {
  return page.content.logo_url
    ? <img src={page.content.logo_url} alt={page.organization.name} className={`${className} w-auto object-contain ${invert ? "brightness-0 invert" : ""}`} />
    : <p className={`${className} flex items-center text-lg font-bold`}>{page.organization.name}</p>;
}
function Actions({ look, center, onBand }: { look: Look; center?: boolean; onBand?: boolean }) {
  const tabIndex = useEditing() ? -1 : undefined;
  return <div className={`mt-8 flex flex-wrap gap-3 ${center ? "justify-center" : ""}`}>
    <a href="#join" tabIndex={tabIndex} className={tpButton} style={onBand ? { background: look.ink, color: look.accent } : undefined}>Join our talent pool</a>
    {look.page.content.sections.some((section) => section.type === "roles") && <a href="#roles" tabIndex={tabIndex} className={tpGhost} style={onBand ? { borderColor: look.ink, color: look.ink } : undefined}>See open roles</a>}
  </div>;
}

const HERO_TITLE = {
  band: "max-w-4xl text-4xl font-bold uppercase leading-[0.95] sm:text-6xl", stacked: "max-w-3xl text-5xl font-medium leading-[1.05] sm:text-6xl",
  split: "text-4xl font-semibold leading-tight sm:text-5xl", photo: "text-4xl font-semibold leading-tight sm:text-5xl", centered: "text-4xl font-semibold leading-tight sm:text-5xl",
} as const;
function Hero({ section, look }: SectionProps) {
  const { page, theme, accent, ink } = look;
  const edit = useEditing();
  const title = <Heading section={section} look={look} as="h1" className={HERO_TITLE[theme.hero]} />;
  const lead = "mt-5 max-w-xl space-y-3 text-lg leading-relaxed";
  const image = section.image_url, alt = `${page.organization.name} at work`;
  if (theme.hero === "split") return <Section section={section}><div className={`grid items-center gap-10 ${image ? "md:grid-cols-[1.1fr_1fr]" : ""}`}>
    <div><Logo page={page} className="mb-8 h-9" />{title}<Body section={section} look={look} className={lead} /><Actions look={look} /></div>
    {image && <img src={image} alt={alt} className="aspect-[4/3] w-full object-cover" style={{ borderRadius: theme.radius }} />}
  </div></Section>;
  if (theme.hero === "stacked") return <Section section={section}><div>
    <Logo page={page} className="mb-10 h-8" />{title}<Body section={section} look={look} className={lead} /><Actions look={look} />
    {image && <img src={image} alt={alt} className="mt-12 aspect-[21/9] w-full object-cover" />}
  </div></Section>;
  if (theme.hero === "band" || (theme.hero === "photo" && !image)) return <Section section={section} style={{ background: accent, color: ink }}><div>
    <Logo page={page} className="mb-8 h-9" invert={Boolean(page.content.logo_url) && ink === "#ffffff"} />{title}
    {theme.hero === "band" ? <Body section={section} look={look} className={lead} style={{ opacity: 0.85 }} linkStyle={{}} /> : <Body section={section} look={look} className={lead} />}
    <Actions look={look} onBand />
  </div></Section>;
  if (theme.hero === "photo") return <Section section={section}><div className="relative overflow-hidden" style={{ borderRadius: theme.radius }}>
    <img src={image!} alt={alt} className="h-[480px] w-full object-cover sm:h-[520px]" />
    <div className="absolute inset-x-4 bottom-4 max-w-lg p-6 shadow-xl sm:inset-x-auto sm:bottom-6 sm:left-6" style={{ background: theme.surface, borderRadius: `calc(${theme.radius} - 6px)` }}>
      <Logo page={page} className="mb-4 h-7" />{title}<Body section={section} look={look} className="mt-3 space-y-2" />
      <div className="mt-5"><a href="#join" tabIndex={edit ? -1 : undefined} className={tpButton}>Join our talent pool</a></div>
    </div>
  </div></Section>;
  return <Section section={section}><div className="text-center">
    <div className="flex justify-center"><Logo page={page} className="mb-8 h-9" /></div>
    <div className="mx-auto max-w-3xl">{title}</div><div className="flex justify-center"><Body section={section} look={look} className={lead} /></div><Actions look={look} center />
    {image && <img src={image} alt={alt} className="mt-12 aspect-[21/9] w-full object-cover opacity-90" style={{ borderRadius: theme.radius }} />}
  </div></Section>;
}

function Card({ section, look, index }: SectionProps & { index: number }) {
  const { theme, accent, ink } = look;
  if (theme.cards === "lines") return <div className="grid grid-cols-[3rem_1fr] gap-4 border-t py-6" style={{ borderColor: theme.line }}>
    <span className="text-sm tabular-nums" style={{ color: accent, fontFamily: theme.heading }}>{String(index + 1).padStart(2, "0")}</span>
    <div><ItemTitle section={section} look={look} index={index} className="text-lg font-semibold" /><ItemText section={section} look={look} index={index} className="mt-1" style={look.muted} /></div>
  </div>;
  if (theme.cards === "blocks") return <div className="p-6" style={{ background: index === 0 ? accent : theme.surface, color: index === 0 ? ink : theme.ink }}>
    <ItemTitle section={section} look={look} index={index} className="text-xl font-bold" /><ItemText section={section} look={index === 0 ? { ...look, link: {} } : look} index={index} className="mt-2" style={{ opacity: 0.8 }} />
  </div>;
  return <div className="border p-6" style={{ background: theme.surface, borderColor: theme.line, borderRadius: theme.radius }}>
    <ItemTitle section={section} look={look} index={index} className="font-semibold" /><ItemText section={section} look={look} index={index} className="mt-2 text-sm leading-relaxed" style={look.muted} />
  </div>;
}
function Why({ section, look }: SectionProps) {
  return <Section section={section}><Heading section={section} look={look} />
    <div className={`mt-10 grid gap-4 ${look.theme.cards === "lines" ? "" : "sm:grid-cols-2"}`}>{(section.items || []).map((_, index) => <Card key={index} section={section} look={look} index={index} />)}</div>
  </Section>;
}

function Roles({ section, look }: SectionProps) {
  const { page, theme, muted, link } = look;
  const edit = useEditing();
  return <Section section={section} style={{ background: theme.surface }} id="roles"><Heading section={section} look={look} />{page.roles.length
    ? <ul className="mt-8 divide-y border-y" style={{ borderColor: theme.line }}>{page.roles.map((role) => <li key={role.job_id} style={{ borderColor: theme.line }}>
      <Link to={`/talent/${page.organization.slug}/jobs/${role.job_id}`} tabIndex={edit ? -1 : undefined} className="group flex flex-wrap items-center justify-between gap-3 py-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--tp-accent)]">
        <span><span className="block font-semibold">{role.title}</span>{roleMeta(role) && <span className="text-sm" style={muted}>{roleMeta(role)}</span>}</span>
        <span className="text-sm font-semibold transition-transform group-hover:translate-x-0.5" style={link}>View role →</span>
      </Link></li>)}</ul>
    : <p className="mt-6" style={muted}>No open roles right now. Join the talent pool to hear first when one opens.</p>}</Section>;
}

function How({ section, look }: SectionProps) {
  const { theme, accent, ink } = look;
  return <Section section={section}><Heading section={section} look={look} /><ol className="mt-10 grid gap-6 sm:grid-cols-3">{(section.items || []).map((_, index) => <li key={index}>
    <span className="flex h-10 w-10 items-center justify-center text-sm font-bold" style={{ background: accent, color: ink, borderRadius: theme.radius === "0px" ? 0 : 999 }}>{index + 1}</span>
    <ItemTitle section={section} look={look} index={index} className="mt-4 font-semibold" /><ItemText section={section} look={look} index={index} className="mt-1 text-sm" style={look.muted} />
  </li>)}</ol></Section>;
}

function Faq({ section, look }: SectionProps) {
  const edit = useEditing();
  return <Section section={section} style={{ background: look.theme.surface }}><div className="grid gap-8 md:grid-cols-[1fr_2fr]"><Heading section={section} look={look} /><div>{(section.items || []).map((_, index) => {
    const answer = <ItemText section={section} look={look} index={index} className="mt-2 text-sm" style={look.muted} />;
    // In the editor every answer is open, and the question is a plain block: a summary would toggle on Space while typing.
    return edit
      ? <div key={index} className="border-b py-4" style={{ borderColor: look.theme.line }}><ItemTitle section={section} look={look} index={index} as="div" className="ml-[1.1em] list-item list-[disclosure-open] font-semibold" style={{}} />{answer}</div>
      : <details key={index} className="border-b py-4" style={{ borderColor: look.theme.line }} open={index === 0}><ItemTitle section={section} look={look} index={index} as="summary" className="cursor-pointer font-semibold" style={{}} />{answer}</details>;
  })}</div></div></Section>;
}

function TextImage({ section, look }: SectionProps) {
  return <Section section={section}><div className={`grid items-center gap-10 ${section.image_url ? "md:grid-cols-2" : ""}`}>
    <div className={section.image_side === "left" ? "md:order-last" : ""}><Heading section={section} look={look} /><Body section={section} look={look} className="mt-4 space-y-3 text-lg leading-relaxed" /></div>
    {section.image_url && <img src={section.image_url} alt="" className="aspect-[5/4] w-full object-cover" style={{ borderRadius: look.theme.radius }} />}
  </div></Section>;
}

function About({ section, look }: SectionProps) {
  return <Section section={section} style={{ background: look.theme.surface }}><div className="grid gap-6 md:grid-cols-[1fr_2fr]"><Heading section={section} look={look} /><Body section={section} look={look} className="space-y-4 text-lg leading-relaxed" /></div></Section>;
}

function Signup({ section, look, form }: SectionProps & { form: ReactNode }) {
  const { theme } = look;
  return <Section section={section} id="join"><div className="mx-auto max-w-lg border p-6 sm:p-8" style={{ borderColor: theme.line, borderRadius: theme.radius, background: theme.key === "dark" ? theme.surface : theme.bg }}>
    <Heading section={section} look={look} /><Body section={section} look={look} className="mt-1 space-y-2 text-sm" /><div className="mt-6">{form}</div>
  </div></Section>;
}

const SECTIONS: Record<string, (props: SectionProps) => ReactNode> = { hero: Hero, about: About, why: Why, roles: Roles, how: How, faq: Faq, text_image: TextImage };
export default function PublicTalentPage({ page, signup, edit }: { page: PublicPage; signup: ReactNode; edit?: PageEditing }) {
  const theme = themeFor(page.content.theme);
  const { style, accent, ink } = themeStyle(theme, page.content.accent);
  const look: Look = { page, theme, accent, ink, heading: { fontFamily: theme.heading, letterSpacing: theme.key === "editorial" ? "-0.01em" : "-0.025em" }, muted: { color: theme.muted }, link: { color: accent } };
  const context = useMemo(() => ({ edit }), [edit]);
  return <PageContext.Provider value={context}><div className="tp min-h-screen" style={style}><style>{TP_RESET}</style>
    <main>{page.content.sections.map((section) => {
      if (section.type === "signup") return <Signup key={section.id} section={section} look={look} form={signup} />;
      const Draw = SECTIONS[section.type];
      return Draw ? <Draw key={section.id} section={section} look={look} /> : null;
    })}</main>
    <footer className="border-t px-6 py-8 text-center text-xs" style={{ borderColor: theme.line, color: theme.muted }}>{page.organization.name} · Talent pool powered by STECHAD</footer>
  </div></PageContext.Provider>;
}
