import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router-dom";
import RichText from "./RichText";
import { TP_RESET, themeFor, themeStyle, tpButton, tpGhost } from "./themes";
import { roleMeta, type PageSection, type PublicPage } from "./api";

// The organization's public talent page, drawn from its theme and its enabled sections, in order.
function Logo({ page, className, invert }: { page: PublicPage; className: string; invert?: boolean }) {
  return page.content.logo_url
    ? <img src={page.content.logo_url} alt={page.organization.name} className={`${className} w-auto object-contain ${invert ? "brightness-0 invert" : ""}`} />
    : <p className={`${className} flex items-center text-lg font-bold`}>{page.organization.name}</p>;
}

const SECTION_NAMES: Record<string, string> = { hero: "Hero", about: "About us", why: "Why work with us", roles: "Open roles", how: "How it works", faq: "Questions", text_image: "Text and image", signup: "Sign-up" };
// In the editor's click-to-edit preview, onPick makes each section selectable and outlines the picked one.
export default function PublicTalentPage({ page, signup, onPick, picked }: { page: PublicPage; signup: ReactNode; onPick?: (id: string) => void; picked?: string }) {
  const theme = themeFor(page.content.theme);
  const { style, accent, ink } = themeStyle(theme, page.content.accent);
  const h: CSSProperties = { fontFamily: theme.heading, letterSpacing: theme.key === "editorial" ? "-0.01em" : "-0.025em" };
  const muted: CSSProperties = { color: theme.muted };
  const link: CSSProperties = { color: accent };
  const hasRoles = page.content.sections.some((section) => section.type === "roles");
  const wrap = (section: PageSection, children: ReactNode, sectionStyle?: CSSProperties, id?: string) =>
    <section key={section.id} id={onPick ? undefined : id} aria-labelledby={`tp-${section.id}`} data-section={section.id} className={onPick ? "group relative cursor-pointer" : undefined} style={sectionStyle}
      onClick={onPick ? (event) => { event.preventDefault(); onPick(section.id); } : undefined}>
      {onPick && <span aria-hidden className={`pointer-events-none absolute inset-0 z-10 border-4 ${picked === section.id ? "border-[#2563eb]" : "border-transparent group-hover:border-[#93c5fd]"}`} />}
      {onPick && picked === section.id && <span aria-hidden className="absolute left-4 top-4 z-20 rounded-md bg-[#2563eb] px-3 py-1 text-lg font-semibold text-white">{SECTION_NAMES[section.type]}</span>}
      <div className="mx-auto max-w-5xl px-6 py-16 sm:py-20">{children}</div></section>;
  const heading = (section: PageSection) => <h2 id={`tp-${section.id}`} className="text-3xl font-semibold sm:text-4xl" style={h}>{section.title}</h2>;
  const card = (title: string, text: string, index: number) => theme.cards === "lines"
    ? <div key={index} className="grid grid-cols-[3rem_1fr] gap-4 border-t py-6" style={{ borderColor: theme.line }}><span className="text-sm tabular-nums" style={{ color: accent, fontFamily: theme.heading }}>{String(index + 1).padStart(2, "0")}</span><div><h3 className="text-lg font-semibold" style={h}>{title}</h3><p className="mt-1" style={muted}>{text}</p></div></div>
    : theme.cards === "blocks"
      ? <div key={index} className="p-6" style={{ background: index === 0 ? accent : theme.surface, color: index === 0 ? ink : theme.ink }}><h3 className="text-xl font-bold" style={h}>{title}</h3><p className="mt-2 opacity-80">{text}</p></div>
      : <div key={index} className="border p-6" style={{ background: theme.surface, borderColor: theme.line, borderRadius: theme.radius }}><h3 className="font-semibold" style={h}>{title}</h3><p className="mt-2 text-sm leading-relaxed" style={muted}>{text}</p></div>;
  const actions = (center = false, onBand = false) => <div className={`mt-8 flex flex-wrap gap-3 ${center ? "justify-center" : ""}`}>
    <a href="#join" className={tpButton} style={onBand ? { background: ink, color: accent } : undefined}>Join our talent pool</a>
    {hasRoles && <a href="#roles" className={tpGhost} style={onBand ? { borderColor: ink, color: ink } : undefined}>See open roles</a>}
  </div>;
  const render = (section: PageSection) => {
    switch (section.type) {
      case "hero": {
        const title = <h1 id={`tp-${section.id}`} className={theme.hero === "band" ? "max-w-4xl text-4xl font-bold uppercase leading-[0.95] sm:text-6xl" : theme.hero === "stacked" ? "max-w-3xl text-5xl font-medium leading-[1.05] sm:text-6xl" : "text-4xl font-semibold leading-tight sm:text-5xl"} style={h}>{section.title}</h1>;
        const lead = <RichText text={section.body} className="mt-5 max-w-xl space-y-3 text-lg leading-relaxed" style={theme.hero === "band" ? { opacity: 0.85 } : muted} linkStyle={theme.hero === "band" ? undefined : link} />;
        const image = section.image_url;
        const alt = `${page.organization.name} at work`;
        if (theme.hero === "split") return wrap(section, <div className={`grid items-center gap-10 ${image ? "md:grid-cols-[1.1fr_1fr]" : ""}`}><div><Logo page={page} className="mb-8 h-9" />{title}{lead}{actions()}</div>{image && <img src={image} alt={alt} className="aspect-[4/3] w-full object-cover" style={{ borderRadius: theme.radius }} />}</div>);
        if (theme.hero === "stacked") return wrap(section, <div><Logo page={page} className="mb-10 h-8" />{title}{lead}{actions()}{image && <img src={image} alt={alt} className="mt-12 aspect-[21/9] w-full object-cover" />}</div>);
        if (theme.hero === "band" || (theme.hero === "photo" && !image)) return wrap(section, <div><Logo page={page} className="mb-8 h-9" invert={Boolean(page.content.logo_url) && ink === "#ffffff"} />{title}{lead}{actions(false, true)}</div>, { background: accent, color: ink });
        if (theme.hero === "photo") return wrap(section, <div className="relative overflow-hidden" style={{ borderRadius: theme.radius }}><img src={image!} alt={alt} className="h-[480px] w-full object-cover sm:h-[520px]" /><div className="absolute inset-x-4 bottom-4 max-w-lg p-6 shadow-xl sm:inset-x-auto sm:bottom-6 sm:left-6" style={{ background: theme.surface, borderRadius: `calc(${theme.radius} - 6px)` }}><Logo page={page} className="mb-4 h-7" />{title}<RichText text={section.body} className="mt-3 space-y-2" style={muted} linkStyle={link} /><div className="mt-5"><a href="#join" className={tpButton}>Join our talent pool</a></div></div></div>);
        return wrap(section, <div className="text-center"><div className="flex justify-center"><Logo page={page} className="mb-8 h-9" /></div><div className="mx-auto max-w-3xl">{title}</div><div className="flex justify-center">{lead}</div>{actions(true)}{image && <img src={image} alt={alt} className="mt-12 aspect-[21/9] w-full object-cover opacity-90" style={{ borderRadius: theme.radius }} />}</div>);
      }
      case "about": return wrap(section, <div className="grid gap-6 md:grid-cols-[1fr_2fr]">{heading(section)}<RichText text={section.body} className="space-y-4 text-lg leading-relaxed" style={muted} linkStyle={link} /></div>, { background: theme.surface });
      case "why": return wrap(section, <>{heading(section)}<div className={`mt-10 grid gap-4 ${theme.cards === "lines" ? "" : "sm:grid-cols-2"}`}>{(section.items || []).map((item, index) => card(item.title, item.text, index))}</div></>);
      case "roles": return wrap(section, <>{heading(section)}{page.roles.length
        ? <ul className="mt-8 divide-y border-y" style={{ borderColor: theme.line }}>{page.roles.map((role) => <li key={role.job_id} style={{ borderColor: theme.line }}>
          <Link to={`/talent/${page.organization.slug}/jobs/${role.job_id}`} className="group flex flex-wrap items-center justify-between gap-3 py-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--tp-accent)]">
            <span><span className="block font-semibold">{role.title}</span>{roleMeta(role) && <span className="text-sm" style={muted}>{roleMeta(role)}</span>}</span>
            <span className="text-sm font-semibold transition-transform group-hover:translate-x-0.5" style={link}>View role →</span>
          </Link></li>)}</ul>
        : <p className="mt-6" style={muted}>No open roles right now. Join the talent pool to hear first when one opens.</p>}</>, { background: theme.surface }, "roles");
      case "how": return wrap(section, <>{heading(section)}<ol className="mt-10 grid gap-6 sm:grid-cols-3">{(section.items || []).map((item, index) => <li key={index}><span className="flex h-10 w-10 items-center justify-center text-sm font-bold" style={{ background: accent, color: ink, borderRadius: theme.radius === "0px" ? 0 : 999 }}>{index + 1}</span><h3 className="mt-4 font-semibold" style={h}>{item.title}</h3><p className="mt-1 text-sm" style={muted}>{item.text}</p></li>)}</ol></>);
      case "text_image": return wrap(section, <div className={`grid items-center gap-10 ${section.image_url ? "md:grid-cols-2" : ""}`}><div className={section.image_side === "left" ? "md:order-last" : ""}>{heading(section)}<RichText text={section.body} className="mt-4 space-y-3 text-lg leading-relaxed" style={muted} linkStyle={link} /></div>{section.image_url && <img src={section.image_url} alt="" className="aspect-[5/4] w-full object-cover" style={{ borderRadius: theme.radius }} />}</div>);
      case "faq": return wrap(section, <div className="grid gap-8 md:grid-cols-[1fr_2fr]">{heading(section)}<div>{(section.items || []).map((item, index) => <details key={index} className="border-b py-4" style={{ borderColor: theme.line }} open={index === 0}><summary className="cursor-pointer font-semibold">{item.title}</summary><p className="mt-2 text-sm" style={muted}>{item.text}</p></details>)}</div></div>, { background: theme.surface });
      case "signup": return wrap(section, <div className="mx-auto max-w-lg border p-6 sm:p-8" style={{ borderColor: theme.line, borderRadius: theme.radius, background: theme.key === "dark" ? theme.surface : theme.bg }}>
        {heading(section)}<RichText text={section.body} className="mt-1 space-y-2 text-sm" style={muted} linkStyle={link} /><div className="mt-6">{signup}</div></div>, undefined, "join");
      default: return null;
    }
  };
  return <div className="tp min-h-screen" style={style}><style>{TP_RESET}</style>
    <main>{page.content.sections.map(render)}</main>
    <footer className="border-t px-6 py-8 text-center text-xs" style={{ borderColor: theme.line, color: theme.muted }}>{page.organization.name} · Talent pool powered by STECHAD</footer>
  </div>;
}
