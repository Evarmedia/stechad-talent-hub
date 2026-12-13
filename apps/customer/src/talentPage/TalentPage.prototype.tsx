// PROTOTYPE — throwaway. Answers: which themes and which editor layout for the organization talent page?
// ?view=page|editor  ?theme=clean|editorial|bold|warm|dark  ?editor=A|B|C  ?device=desktop|phone
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";

type SectionType = "hero" | "about" | "why" | "roles" | "how" | "faq" | "textImage" | "signup";
type Section = { id: string; type: SectionType; enabled: boolean; title: string; body?: string; items?: { title: string; text: string }[]; image?: string; imageSide?: "left" | "right" };
type Theme = { key: string; name: string; note: string; heading: string; body: string; bg: string; surface: string; ink: string; muted: string; line: string; accent: string; radius: string; hero: "split" | "stacked" | "band" | "photo" | "centered"; cards: "cards" | "lines" | "blocks" };

const themes: Theme[] = [
  { key: "clean", name: "Clean", note: "Quiet, product-like. Fits most companies.", heading: "Inter, sans-serif", body: "Inter, sans-serif", bg: "#ffffff", surface: "#f8fafc", ink: "#0f172a", muted: "#64748b", line: "#e2e8f0", accent: "#2563eb", radius: "14px", hero: "split", cards: "cards" },
  { key: "editorial", name: "Editorial", note: "Serif headlines, generous space. Studios and agencies.", heading: "Fraunces, Georgia, serif", body: "Inter, sans-serif", bg: "#faf7f2", surface: "#f3eee6", ink: "#1c1917", muted: "#6b625a", line: "#e4dccf", accent: "#b4532a", radius: "4px", hero: "stacked", cards: "lines" },
  { key: "bold", name: "Bold", note: "Big type and colour bands. Young brands, tech.", heading: "'Space Grotesk', sans-serif", body: "Inter, sans-serif", bg: "#ffffff", surface: "#f4f4f5", ink: "#09090b", muted: "#52525b", line: "#d4d4d8", accent: "#059669", radius: "0px", hero: "band", cards: "blocks" },
  { key: "warm", name: "Warm", note: "Photo-led and friendly. Hospitality, care, retail.", heading: "'DM Sans', sans-serif", body: "'DM Sans', sans-serif", bg: "#fff8f0", surface: "#ffffff", ink: "#292524", muted: "#78716c", line: "#f1e4d3", accent: "#b45309", radius: "22px", hero: "photo", cards: "cards" },
  { key: "dark", name: "Dark", note: "Dark ground, bright accent. Engineering teams.", heading: "'Inter Tight', Inter, sans-serif", body: "Inter, sans-serif", bg: "#0b0f14", surface: "#121821", ink: "#e6edf3", muted: "#9aa7b4", line: "#223040", accent: "#2dd4bf", radius: "12px", hero: "centered", cards: "cards" },
];

// WCAG contrast: the accent is nudged darker (light grounds) or lighter (dark grounds) until text on it and it on the ground read.
const lum = (hex: string) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }).reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i], 0); };
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const shade = (hex: string, step: number) => "#" + [16, 8, 0].map((s) => Math.max(0, Math.min(255, ((parseInt(hex.slice(1), 16) >> s) & 255) + step)).toString(16).padStart(2, "0")).join("");
function readableAccent(accent: string, bg: string) {
  const dark = lum(bg) < 0.2; let value = accent, tries = 0;
  while (contrast(value, bg) < 4.5 && tries++ < 40) value = shade(value, dark ? 8 : -8);
  return { value, adjusted: value !== accent };
}

const photo = (id: string, w = 1400) => `https://images.unsplash.com/${id}?w=${w}&q=70&auto=format&fit=crop`;
const initialSections: Section[] = [
  { id: "hero", type: "hero", enabled: true, title: "Design and build with Kora Studio", body: "We're a product studio in Lagos. Join our talent pool to hear first when a project fits your skills — contract, part-time or full-time.", image: photo("photo-1522071820081-009f0129c71c") },
  { id: "about", type: "about", enabled: true, title: "About us", body: "Since 2019 we've shipped apps for banks, clinics and schools across West Africa. Our core team is twelve people; most projects add two to six specialists from our talent pool." },
  { id: "why", type: "why", enabled: true, title: "Why work with us", items: [{ title: "Paid on time", text: "Invoices are paid within 7 days, in naira or dollars." }, { title: "Real briefs", text: "Every project starts with a written brief and a named lead." }, { title: "Remote first", text: "Work from anywhere; our Yaba office is open when you want it." }, { title: "Grow with us", text: "Half of our full-time team started as contractors." }] },
  { id: "roles", type: "roles", enabled: true, title: "Open roles" },
  { id: "how", type: "how", enabled: true, title: "How it works", items: [{ title: "Sign up", text: "Tell us your main skill and where you are. A CV helps but is optional." }, { title: "We review", text: "Our team looks at every profile within a week." }, { title: "Get matched", text: "When a project fits, your lead contacts you with the brief." }] },
  { id: "studio", type: "textImage", enabled: true, title: "Life at the studio", body: "Fridays are for demos: everyone, including contractors, shows what they shipped that week.", image: photo("photo-1600880292203-757bb62b4baf", 1000), imageSide: "right" },
  { id: "faq", type: "faq", enabled: true, title: "Questions", items: [{ title: "Is there a fee to join?", text: "No. Joining our talent pool is free." }, { title: "Who sees my profile?", text: "Only Kora Studio. Other companies on STECHAD can't see it." }, { title: "Can I leave later?", text: "Yes, from your profile at any time. We delete your profile with us." }] },
  { id: "signup", type: "signup", enabled: true, title: "Join our talent pool", body: "It takes two minutes." },
];
const roles = [{ title: "Senior Product Designer", meta: "Remote · Contract · 3 months" }, { title: "Frontend Engineer (React)", meta: "Lagos, hybrid · Full-time" }, { title: "Brand Illustrator", meta: "Remote · Per project" }];
const sectionNames: Record<SectionType, string> = { hero: "Hero", about: "About us", why: "Why work with us", roles: "Open roles", how: "How it works", faq: "FAQ", textImage: "Text + image", signup: "Sign-up" };

// ——— The public page, drawn from a theme + sections ———
function PublicPage({ theme, accent, sections, logo, onPick, picked }: { theme: Theme; accent: string; sections: Section[]; logo: string; onPick?: (id: string) => void; picked?: string }) {
  const vars = { "--bg": theme.bg, "--surface": theme.surface, "--ink": theme.ink, "--muted": theme.muted, "--line": theme.line, "--accent": accent, "--r": theme.radius, background: theme.bg, color: theme.ink, fontFamily: theme.body } as CSSProperties;
  const h = { fontFamily: theme.heading, letterSpacing: theme.key === "editorial" ? "-0.01em" : "-0.025em" } as CSSProperties;
  const onAccent = lum(accent) > 0.4 ? "#0b0f14" : "#ffffff";
  const button = (label: string, ghost = false) => <span className="inline-flex h-11 items-center justify-center px-5 text-sm font-semibold transition-transform hover:-translate-y-px active:translate-y-0" style={{ borderRadius: theme.radius === "0px" ? 0 : 999, background: ghost ? "transparent" : accent, color: ghost ? theme.ink : onAccent, border: ghost ? `1px solid ${theme.line}` : "none" }}>{label}</span>;
  const wrap = (s: Section, children: ReactNode, style?: CSSProperties) => <section key={s.id} data-section={s.id} onClick={onPick ? (e) => { e.stopPropagation(); onPick(s.id); } : undefined} className={`relative ${onPick ? "cursor-pointer" : ""}`} style={style}>
    {onPick && <span className={`pointer-events-none absolute inset-0 z-10 border-2 ${picked === s.id ? "border-[#2563eb]" : "border-transparent"} transition-colors`} />}
    {onPick && picked === s.id && <span className="absolute left-3 top-3 z-20 rounded bg-[#2563eb] px-2 py-0.5 text-xs font-semibold text-white">{sectionNames[s.type]}</span>}
    <div className="mx-auto max-w-5xl px-6 py-16 sm:py-20">{children}</div></section>;
  const card = (title: string, text: string, i: number) => theme.cards === "lines"
    ? <div key={title} className="grid grid-cols-[3rem_1fr] gap-4 border-t py-6" style={{ borderColor: theme.line }}><span className="text-sm tabular-nums" style={{ color: accent, fontFamily: theme.heading }}>{String(i + 1).padStart(2, "0")}</span><div><h3 className="text-lg font-semibold" style={h}>{title}</h3><p className="mt-1" style={{ color: theme.muted }}>{text}</p></div></div>
    : theme.cards === "blocks"
      ? <div key={title} className="p-6" style={{ background: i === 0 ? accent : theme.surface, color: i === 0 ? onAccent : theme.ink }}><h3 className="text-xl font-bold" style={h}>{title}</h3><p className="mt-2 opacity-80">{text}</p></div>
      : <div key={title} className="border p-6" style={{ background: theme.surface, borderColor: theme.line, borderRadius: theme.radius }}><h3 className="font-semibold" style={h}>{title}</h3><p className="mt-2 text-sm leading-relaxed" style={{ color: theme.muted }}>{text}</p></div>;
  const field = (label: string, type = "text") => <label className="block text-sm font-medium">{label}<input type={type} readOnly className="mt-1 h-11 w-full border px-3 text-sm" style={{ background: theme.bg, borderColor: theme.line, borderRadius: `min(var(--r), 10px)`, color: theme.ink }} /></label>;
  const heading = (t: string, big = false) => <h2 className={`${big ? "text-4xl sm:text-5xl" : "text-3xl sm:text-4xl"} font-semibold`} style={h}>{t}</h2>;
  const render = (s: Section) => {
    if (!s.enabled) return null;
    switch (s.type) {
      case "hero": {
        const cta = <div className="mt-8 flex flex-wrap gap-3">{button("Join our talent pool")}{button("See open roles", true)}</div>;
        const lead = <p className="mt-5 max-w-xl text-lg leading-relaxed" style={{ color: theme.muted }}>{s.body}</p>;
        if (theme.hero === "split") return wrap(s, <div className="grid items-center gap-10 md:grid-cols-[1.1fr_1fr]"><div><img src={logo} alt="" className="mb-8 h-9" />{heading(s.title, true)}{lead}{cta}</div><img src={s.image} alt="The Kora Studio team at work" className="aspect-[4/3] w-full object-cover" style={{ borderRadius: theme.radius }} /></div>);
        if (theme.hero === "stacked") return wrap(s, <div><img src={logo} alt="" className="mb-10 h-8" /><h1 className="max-w-3xl text-5xl font-medium leading-[1.05] sm:text-7xl" style={h}>{s.title}</h1>{lead}{cta}<img src={s.image} alt="The Kora Studio team at work" className="mt-12 aspect-[21/9] w-full object-cover" /></div>);
        if (theme.hero === "band") return wrap(s, <div><img src={logo} alt="" className="mb-8 h-9 brightness-0 invert" /><h1 className="max-w-4xl text-5xl font-bold uppercase leading-[0.95] sm:text-7xl" style={h}>{s.title}</h1><p className="mt-6 max-w-xl text-lg opacity-85">{s.body}</p><div className="mt-8 flex flex-wrap gap-3"><span className="inline-flex h-11 items-center bg-white px-5 text-sm font-bold text-black">Join our talent pool</span><span className="inline-flex h-11 items-center border border-white/60 px-5 text-sm font-bold">See open roles</span></div></div>, { background: accent, color: onAccent });
        if (theme.hero === "photo") return wrap(s, <div className="relative overflow-hidden" style={{ borderRadius: theme.radius }}><img src={s.image} alt="The Kora Studio team at work" className="h-[520px] w-full object-cover" /><div className="absolute inset-x-4 bottom-4 max-w-lg p-6 shadow-xl sm:inset-x-auto sm:left-6 sm:bottom-6" style={{ background: theme.surface, borderRadius: `calc(${theme.radius} - 6px)` }}><img src={logo} alt="" className="mb-4 h-7" /><h1 className="text-3xl font-bold sm:text-4xl" style={h}>{s.title}</h1><p className="mt-3" style={{ color: theme.muted }}>{s.body}</p><div className="mt-5">{button("Join our talent pool")}</div></div></div>);
        return wrap(s, <div className="text-center"><img src={logo} alt="" className="mx-auto mb-8 h-9 brightness-0 invert" /><h1 className="mx-auto max-w-3xl text-5xl font-semibold leading-tight sm:text-6xl" style={h}>{s.title}</h1><p className="mx-auto mt-5 max-w-xl text-lg" style={{ color: theme.muted }}>{s.body}</p><div className="mt-8 flex justify-center gap-3">{button("Join our talent pool")}{button("See open roles", true)}</div><img src={s.image} alt="The Kora Studio team at work" className="mt-12 aspect-[21/9] w-full object-cover opacity-90" style={{ borderRadius: theme.radius }} /></div>);
      }
      case "about": return wrap(s, <div className="grid gap-6 md:grid-cols-[1fr_2fr]">{heading(s.title)}<p className="text-lg leading-relaxed" style={{ color: theme.muted }}>{s.body}</p></div>, { background: theme.surface });
      case "why": return wrap(s, <>{heading(s.title)}<div className={`mt-10 grid gap-4 ${theme.cards === "lines" ? "" : "sm:grid-cols-2"}`}>{s.items!.map((it, i) => card(it.title, it.text, i))}</div></>);
      case "roles": return wrap(s, <>{heading(s.title)}<ul className="mt-8 divide-y border-y" style={{ borderColor: theme.line }}>{roles.map((r) => <li key={r.title} className="flex flex-wrap items-center justify-between gap-3 py-5" style={{ borderColor: theme.line }}><div><p className="font-semibold">{r.title}</p><p className="text-sm" style={{ color: theme.muted }}>{r.meta}</p></div><span className="text-sm font-semibold" style={{ color: accent }}>View role →</span></li>)}</ul><p className="mt-4 text-xs" style={{ color: theme.muted }}>Pulled from HR Recruitment. Only published jobs show.</p></>, { background: theme.surface });
      case "how": return wrap(s, <>{heading(s.title)}<ol className="mt-10 grid gap-6 sm:grid-cols-3">{s.items!.map((it, i) => <li key={it.title}><span className="flex h-10 w-10 items-center justify-center text-sm font-bold" style={{ background: accent, color: onAccent, borderRadius: theme.radius === "0px" ? 0 : 999 }}>{i + 1}</span><h3 className="mt-4 font-semibold" style={h}>{it.title}</h3><p className="mt-1 text-sm" style={{ color: theme.muted }}>{it.text}</p></li>)}</ol></>);
      case "textImage": return wrap(s, <div className={`grid items-center gap-10 md:grid-cols-2 ${s.imageSide === "left" ? "md:[&>img]:order-first" : ""}`}><div>{heading(s.title)}<p className="mt-4 text-lg leading-relaxed" style={{ color: theme.muted }}>{s.body}</p></div><img src={s.image} alt="Kora Studio office" className="aspect-[5/4] w-full object-cover" style={{ borderRadius: theme.radius }} /></div>);
      case "faq": return wrap(s, <div className="grid gap-8 md:grid-cols-[1fr_2fr]">{heading(s.title)}<div>{s.items!.map((it) => <details key={it.title} className="border-b py-4" style={{ borderColor: theme.line }} open={it === s.items![0]}><summary className="cursor-pointer font-semibold">{it.title}</summary><p className="mt-2 text-sm" style={{ color: theme.muted }}>{it.text}</p></details>)}</div></div>, { background: theme.surface });
      case "signup": return wrap(s, <div className="mx-auto max-w-lg border p-6 sm:p-8" style={{ borderColor: theme.line, borderRadius: theme.radius, background: theme.key === "dark" ? theme.surface : theme.bg }}>
        <h2 className="text-2xl font-semibold" style={h}>{s.title}</h2><p className="mt-1 text-sm" style={{ color: theme.muted }}>{s.body}</p>
        <div className="mt-6 space-y-4"><span className="flex h-11 items-center justify-center border text-sm font-semibold" style={{ borderColor: theme.line, borderRadius: `min(var(--r), 10px)` }}>Continue with Google</span>
          <div className="grid gap-4 sm:grid-cols-2">{field("First name")}{field("Last name")}</div>{field("Email", "email")}{field("Password", "password")}
          <div className="grid gap-4 sm:grid-cols-2">{field("Main skill or role")}{field("Location")}</div>
          <label className="block text-sm font-medium">CV (optional)<span className="mt-1 flex h-11 items-center border border-dashed px-3 text-sm" style={{ borderColor: theme.line, borderRadius: `min(var(--r), 10px)`, color: theme.muted }}>PDF or Word, up to 5 MB</span></label>
          <label className="flex gap-3 text-sm"><input type="checkbox" readOnly className="mt-0.5 h-4 w-4" /><span>I agree to share my profile with <b>Kora Studio</b>, and to the STECHAD Terms and Privacy Policy.</span></label>
          <span className="flex">{button("Join Kora Studio's talent pool")}</span>
          <p className="text-xs" style={{ color: theme.muted }}>Already on STECHAD? Sign in and join without a new account.</p></div></div>);
    }
  };
  return <div className="tp" style={vars}><style>{".tp :is(h1,h2,h3){color:inherit}"}</style>{sections.map(render)}<footer className="border-t px-6 py-8 text-center text-xs" style={{ borderColor: theme.line, color: theme.muted }}>Kora Studio · Talent pool powered by STECHAD</footer></div>;
}

// ——— Editor building blocks ———
const ui = { panel: "rounded-lg border border-slate-200 bg-white", label: "block text-xs font-medium text-slate-600", input: "mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500", btn: "inline-flex h-9 items-center gap-2 rounded-md px-3 text-sm font-medium", primary: "bg-slate-900 text-white hover:bg-slate-800", ghost: "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50" };
function SectionFields({ section, update }: { section: Section; update: (s: Section) => void }) {
  return <div className="space-y-4">
    <label className={ui.label}>Heading<input className={ui.input} value={section.title} onChange={(e) => update({ ...section, title: e.target.value })} /></label>
    {section.body !== undefined && <label className={ui.label}>Text<div className="mt-1 rounded-md border border-slate-300"><div className="flex gap-1 border-b border-slate-200 px-2 py-1 text-xs text-slate-500"><b className="px-1.5">B</b><i className="px-1.5">I</i><span className="px-1.5 underline">Link</span><span className="px-1.5">• List</span><span className="px-1.5">1. List</span><span className="px-1.5">H3</span></div><textarea rows={4} className="w-full resize-y rounded-b-md px-3 py-2 text-sm focus:outline-none" value={section.body} onChange={(e) => update({ ...section, body: e.target.value })} /></div></label>}
    {section.image !== undefined && <div className={ui.label}>Image<div className="mt-1 flex items-center gap-3"><img src={section.image} alt="" className="h-14 w-20 rounded object-cover" /><button type="button" className={`${ui.btn} ${ui.ghost}`}>Choose from library</button></div></div>}
    {section.items && <div className="space-y-3"><p className={ui.label}>Items</p>{section.items.map((it, i) => <div key={i} className="rounded-md border border-slate-200 p-3"><input className={ui.input} value={it.title} onChange={(e) => update({ ...section, items: section.items!.map((x, j) => j === i ? { ...x, title: e.target.value } : x) })} /><textarea rows={2} className={ui.input} value={it.text} onChange={(e) => update({ ...section, items: section.items!.map((x, j) => j === i ? { ...x, text: e.target.value } : x) })} /></div>)}<button type="button" className={`${ui.btn} ${ui.ghost}`}>+ Add item</button></div>}
    {section.type === "roles" && <p className="rounded-md bg-slate-50 p-3 text-xs text-slate-600">Roles come from HR → Recruitment. 3 published jobs will show.</p>}
    {section.type === "signup" && <p className="rounded-md bg-slate-50 p-3 text-xs text-slate-600">The sign-up form's fields are fixed. This block can't be removed.</p>}
  </div>;
}
function DesignFields({ theme, setTheme, accentInput, setAccent, adjusted }: { theme: Theme; setTheme: (k: string) => void; accentInput: string; setAccent: (v: string) => void; adjusted: boolean }) {
  return <div className="space-y-5">
    <div><p className={ui.label}>Theme</p><div className="mt-2 grid gap-2">{themes.map((t) => <button key={t.key} type="button" onClick={() => setTheme(t.key)} className={`flex items-center gap-3 rounded-md border p-2 text-left ${t.key === theme.key ? "border-blue-600 ring-1 ring-blue-600" : "border-slate-200 hover:border-slate-300"}`}><span className="flex h-10 w-14 shrink-0 overflow-hidden rounded border border-slate-200" style={{ background: t.bg }}><span className="m-auto h-2 w-8 rounded-sm" style={{ background: t.accent }} /></span><span><span className="block text-sm font-semibold" style={{ fontFamily: t.heading }}>{t.name}</span><span className="block text-xs text-slate-500">{t.note}</span></span></button>)}</div></div>
    <label className={ui.label}>Accent colour<span className="mt-1 flex items-center gap-2"><input type="color" value={accentInput} onChange={(e) => setAccent(e.target.value)} className="h-9 w-12 rounded border border-slate-300" /><input className={ui.input + " mt-0"} value={accentInput} onChange={(e) => /^#[0-9a-f]{6}$/i.test(e.target.value) && setAccent(e.target.value)} /></span>{adjusted && <span className="mt-1 block text-xs text-amber-700">Adjusted for readability on this theme.</span>}</label>
    <div className={ui.label}>Logo<div className="mt-1 flex items-center gap-3"><span className="flex h-10 w-24 items-center justify-center rounded border border-slate-200 bg-slate-50 text-xs">kora◐</span><button type="button" className={`${ui.btn} ${ui.ghost}`}>Upload</button></div></div>
  </div>;
}
function SharingFields() {
  return <div className="space-y-4 text-sm">
    <label className={ui.label}>Page address<span className="mt-1 flex rounded-md border border-slate-300"><span className="bg-slate-50 px-3 py-2 text-slate-500">stechad.com/talent/</span><input className="w-full rounded-r-md px-2 text-sm focus:outline-none" defaultValue="kora-studio" /></span></label>
    <div className="flex flex-wrap gap-2"><button type="button" className={`${ui.btn} ${ui.primary}`}>Copy link</button><button type="button" className={`${ui.btn} ${ui.ghost}`}>Download QR code</button></div>
    <label className={ui.label}>Invite by email<textarea rows={3} className={ui.input} placeholder="ada@example.com, tolu@example.com" /></label>
    <button type="button" className={`${ui.btn} ${ui.ghost}`}>Send invites</button>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" defaultChecked /> New sign-ups need approval</label>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" /> Hide from search engines</label>
  </div>;
}
function SectionList({ sections, picked, pick, toggle }: { sections: Section[]; picked: string; pick: (id: string) => void; toggle: (id: string) => void }) {
  return <ul className="space-y-1">{sections.map((s) => <li key={s.id}><div className={`group flex items-center gap-2 rounded-md px-2 py-2 text-sm ${picked === s.id ? "bg-blue-50 text-blue-900" : "hover:bg-slate-50"}`}>
    <span className="cursor-grab text-slate-400" aria-hidden>⋮⋮</span>
    <button type="button" className={`flex-1 border-0 bg-transparent text-left ${s.enabled ? "" : "text-slate-400 line-through"}`} onClick={() => pick(s.id)}>{s.type === "textImage" || s.type === "about" ? s.title : sectionNames[s.type]}</button>
    {s.type !== "signup" && s.type !== "hero" && <button type="button" onClick={() => toggle(s.id)} className="border-0 bg-transparent text-xs text-slate-500 hover:text-slate-900">{s.enabled ? "Hide" : "Show"}</button>}
  </div></li>)}<li><button type="button" className="mt-2 w-full rounded-md border border-dashed border-slate-300 py-2 text-sm text-slate-600 hover:bg-slate-50">+ Add section</button></li></ul>;
}
const TopBar = ({ children }: { children?: ReactNode }) => <header className="flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4">
  <div className="flex items-center gap-3"><span className="text-sm font-semibold">Talent page</span><span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">Draft · unpublished changes</span></div>
  <div className="flex items-center gap-2">{children}<button type="button" className={`${ui.btn} ${ui.ghost}`}>Versions</button><button type="button" className={`${ui.btn} ${ui.ghost}`}>Preview</button><button type="button" className={`${ui.btn} ${ui.primary}`}>Publish</button></div></header>;
function Scaled({ children, width = 1280 }: { children: ReactNode; width?: number }) {
  const [box, setBox] = useState<HTMLDivElement | null>(null); const [scale, setScale] = useState(0.5);
  useEffect(() => { if (!box) return; const r = new ResizeObserver(() => setScale(box.clientWidth / width)); r.observe(box); return () => r.disconnect(); }, [box, width]);
  return <div ref={setBox} className="h-full w-full overflow-y-auto overflow-x-hidden"><div style={{ width, transform: `scale(${scale})`, transformOrigin: "0 0" }}>{children}</div></div>;
}

// ——— The three editor layouts ———
function EditorA(p: EditorProps) {
  const [tab, setTab] = useState<"content" | "design" | "sharing">("content");
  const section = p.sections.find((s) => s.id === p.picked)!;
  return <div className="flex h-screen flex-col bg-slate-100"><TopBar />
    <div className="grid min-h-0 flex-1 grid-cols-[240px_340px_minmax(0,1fr)]">
      <aside className="overflow-y-auto border-r border-slate-200 bg-white p-3"><SectionList sections={p.sections} picked={p.picked} pick={(id) => { p.pick(id); setTab("content"); }} toggle={p.toggle} /></aside>
      <aside className="overflow-y-auto border-r border-slate-200 bg-white"><div className="flex border-b border-slate-200">{(["content", "design", "sharing"] as const).map((t) => <button key={t} type="button" onClick={() => setTab(t)} className={`flex-1 rounded-none border-0 border-b-2 bg-transparent py-3 text-sm capitalize ${tab === t ? "border-slate-900 font-semibold" : "border-transparent text-slate-500"}`}>{t}</button>)}</div>
        <div className="p-4">{tab === "content" ? <><h2 className="mb-4 text-sm font-semibold">{sectionNames[section.type]}</h2><SectionFields section={section} update={p.update} /></> : tab === "design" ? <DesignFields {...p.design} /> : <SharingFields />}</div></aside>
      <main className="min-h-0 min-w-0 p-6"><div className="h-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm"><Scaled><PublicPage {...p.page} onPick={p.pick} picked={p.picked} /></Scaled></div></main>
    </div></div>;
}
function EditorB(p: EditorProps) {
  const [open, setOpen] = useState<null | "section" | "design" | "sharing">(null);
  const section = p.sections.find((s) => s.id === p.picked)!;
  return <div className="flex h-screen flex-col bg-slate-100"><TopBar><button type="button" onClick={() => setOpen("design")} className={`${ui.btn} ${ui.ghost}`}>Theme & colours</button><button type="button" onClick={() => setOpen("sharing")} className={`${ui.btn} ${ui.ghost}`}>Share</button></TopBar>
    <div className="relative min-h-0 flex-1 overflow-y-auto"><div className="mx-auto my-6 max-w-[1100px] overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm"><PublicPage {...p.page} onPick={(id) => { p.pick(id); setOpen("section"); }} picked={open === "section" ? p.picked : undefined} /></div>
      <p className="pointer-events-none fixed left-1/2 top-20 -translate-x-1/2 rounded-full bg-slate-900/80 px-3 py-1 text-xs text-white">Click any section to edit it</p></div>
    {open && <aside className="fixed bottom-16 right-0 top-14 w-[380px] overflow-y-auto border-l border-slate-200 bg-white p-5 shadow-2xl">
      <div className="mb-4 flex items-center justify-between"><h2 className="text-sm font-semibold">{open === "section" ? sectionNames[section.type] : open === "design" ? "Theme & colours" : "Share"}</h2><button type="button" onClick={() => setOpen(null)} className="border-0 bg-transparent text-sm text-slate-500">Close</button></div>
      {open === "section" ? <><SectionFields section={section} update={p.update} /><div className="mt-6 flex gap-2 border-t border-slate-200 pt-4 text-sm"><button type="button" className={`${ui.btn} ${ui.ghost}`}>Move up</button><button type="button" className={`${ui.btn} ${ui.ghost}`}>Move down</button>{section.type !== "signup" && section.type !== "hero" && <button type="button" onClick={() => p.toggle(section.id)} className={`${ui.btn} ${ui.ghost}`}>Hide section</button>}</div></> : open === "design" ? <DesignFields {...p.design} /> : <SharingFields />}
    </aside>}</div>;
}
function EditorC(p: EditorProps) {
  const [tab, setTab] = useState<"sections" | "design" | "sharing" | "signups">("sections");
  const [preview, setPreview] = useState(false);
  return <div className="min-h-screen bg-slate-50"><header className="border-b border-slate-200 bg-white"><div className="mx-auto max-w-4xl px-6 pt-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-xl font-semibold">Talent page</h1><p className="text-sm text-slate-500">stechad.com/talent/kora-studio · <span className="text-amber-700">Draft, not published</span></p></div><div className="flex gap-2"><button type="button" onClick={() => setPreview(true)} className={`${ui.btn} ${ui.ghost}`}>Preview</button><button type="button" className={`${ui.btn} ${ui.primary}`}>Publish</button></div></div>
    <nav className="mt-6 flex gap-6 text-sm">{(["sections", "design", "sharing", "signups"] as const).map((t) => <button key={t} type="button" onClick={() => setTab(t)} className={`rounded-none border-0 border-b-2 bg-transparent pb-3 ${tab === t ? "border-slate-900 font-semibold" : "border-transparent text-slate-500"}`}>{{ sections: "Sections", design: "Design", sharing: "Sharing", signups: "Sign-ups (4 pending)" }[t]}</button>)}</nav></div></header>
    <main className="mx-auto max-w-4xl space-y-3 px-6 py-8">
      {tab === "sections" && p.sections.map((s) => <details key={s.id} className={ui.panel} open={s.id === p.picked} onToggle={(e) => (e.target as HTMLDetailsElement).open && p.pick(s.id)}><summary className="flex cursor-pointer items-center gap-3 px-4 py-3"><span className="text-slate-400">⋮⋮</span><span className={`flex-1 font-medium ${s.enabled ? "" : "text-slate-400 line-through"}`}>{sectionNames[s.type]}<span className="ml-2 text-sm font-normal text-slate-500">{s.title}</span></span>{s.type !== "signup" && s.type !== "hero" && <button type="button" onClick={(e) => { e.preventDefault(); p.toggle(s.id); }} className="border-0 bg-transparent text-xs text-slate-500">{s.enabled ? "Hide" : "Show"}</button>}</summary><div className="border-t border-slate-200 p-4"><SectionFields section={s} update={p.update} /></div></details>)}
      {tab === "sections" && <button type="button" className="w-full rounded-lg border border-dashed border-slate-300 py-3 text-sm text-slate-600">+ Add section</button>}
      {tab === "design" && <div className={`${ui.panel} p-5`}><DesignFields {...p.design} /></div>}
      {tab === "sharing" && <div className={`${ui.panel} p-5`}><SharingFields /></div>}
      {tab === "signups" && <div className={`${ui.panel} divide-y divide-slate-200`}>{["Ada Obi · Product designer · Lagos", "Tolu Ade · React engineer · Abuja", "Chidi Eze · Illustrator · Remote", "Zainab Bello · UX writer · Kano"].map((r) => <div key={r} className="flex items-center justify-between px-4 py-3 text-sm"><span>{r}</span><span className="flex gap-2"><button type="button" className={`${ui.btn} ${ui.primary} h-8`}>Approve</button><button type="button" className={`${ui.btn} ${ui.ghost} h-8`}>Decline</button></span></div>)}</div>}
    </main>
    {preview && <div className="fixed inset-0 z-40 bg-black/50 p-6" onClick={() => setPreview(false)}><div className="mx-auto h-full max-w-6xl overflow-y-auto rounded-lg bg-white" onClick={(e) => e.stopPropagation()}><PublicPage {...p.page} /></div></div>}
  </div>;
}
type EditorProps = { sections: Section[]; picked: string; pick: (id: string) => void; toggle: (id: string) => void; update: (s: Section) => void; page: { theme: Theme; accent: string; sections: Section[]; logo: string }; design: { theme: Theme; setTheme: (k: string) => void; accentInput: string; setAccent: (v: string) => void; adjusted: boolean } };

// ——— Prototype shell: URL state + floating bar ———
const logo = "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='120' height='32'><circle cx='16' cy='16' r='12' fill='#111'/><path d='M16 4a12 12 0 0 1 0 24z' fill='#f59e0b'/><text x='36' y='22' font-family='Arial' font-weight='700' font-size='18' fill='#111'>kora</text></svg>`);
function useParam(key: string, fallback: string): [string, (v: string) => void] {
  const [value, setValue] = useState(() => new URLSearchParams(location.search).get(key) || fallback);
  return [value, (v) => { const q = new URLSearchParams(location.search); q.set(key, v); history.replaceState(null, "", `?${q}`); setValue(v); }];
}
export default function TalentPagePrototype() {
  const [view, setView] = useParam("view", "page");
  const [themeKey, setTheme] = useParam("theme", "clean");
  const [editor, setEditor] = useParam("editor", "A");
  const [device, setDevice] = useParam("device", "desktop");
  const [showState, setShowState] = useState(false);
  const theme = themes.find((t) => t.key === themeKey) || themes[0];
  const [accentInput, setAccent] = useState(theme.accent);
  useEffect(() => setAccent(theme.accent), [theme.key, theme.accent]);
  const accent = useMemo(() => readableAccent(accentInput, theme.bg), [accentInput, theme.bg]);
  const [sections, setSections] = useState(initialSections);
  const [picked, pick] = useState("hero");
  const props: EditorProps = { sections, picked, pick, toggle: (id) => setSections((all) => all.map((s) => s.id === id ? { ...s, enabled: !s.enabled } : s)), update: (next) => setSections((all) => all.map((s) => s.id === next.id ? next : s)), page: { theme, accent: accent.value, sections, logo }, design: { theme, setTheme, accentInput, setAccent, adjusted: accent.adjusted } };
  const Editor = editor === "B" ? EditorB : editor === "C" ? EditorC : EditorA;
  const seg = (options: string[], value: string, set: (v: string) => void, label: (v: string) => string = (v) => v) => <span className="flex rounded-md bg-white/10 p-0.5">{options.map((o) => <button key={o} type="button" onClick={() => set(o)} className={`rounded border-0 px-2.5 py-1 text-xs ${o === value ? "bg-white text-slate-900" : "bg-transparent text-white/80 hover:text-white"}`}>{label(o)}</button>)}</span>;
  return <>
    {view === "page" ? <div className={device === "phone" ? "min-h-screen bg-slate-200 py-8" : ""}><div className={device === "phone" ? "mx-auto w-[390px] overflow-hidden rounded-[28px] border-8 border-slate-900 bg-white shadow-2xl" : ""}><PublicPage {...props.page} /></div><div className="h-20" /></div> : <Editor {...props} />}
    <div className="fixed bottom-3 left-1/2 z-50 flex -translate-x-1/2 flex-wrap items-center gap-2 rounded-xl bg-slate-900 px-3 py-2 text-white shadow-2xl">
      <span className="text-xs font-semibold text-amber-300">PROTOTYPE</span>
      {seg(["page", "editor"], view, setView, (v) => v === "page" ? "Public page" : "Editor")}
      {seg(themes.map((t) => t.key), themeKey, setTheme, (v) => themes.find((t) => t.key === v)!.name)}
      {view === "editor" ? seg(["A", "B", "C"], editor, setEditor, (v) => ({ A: "A · Three panes", B: "B · Click to edit", C: "C · Settings tabs" }[v]!)) : seg(["desktop", "phone"], device, setDevice, (v) => v === "desktop" ? "Desktop" : "Phone")}
      <button type="button" onClick={() => setShowState((v) => !v)} className="border-0 bg-transparent text-xs text-white/70 underline">State</button>
    </div>
    {showState && <pre className="fixed bottom-16 left-1/2 z-50 max-h-72 w-[560px] -translate-x-1/2 overflow-auto rounded-lg bg-slate-900 p-3 text-[11px] text-emerald-200 shadow-2xl">{JSON.stringify({ view, theme: theme.key, editor, device, accent: { chosen: accentInput, shown: accent.value, adjusted: accent.adjusted }, sections: sections.map((s) => `${s.enabled ? "●" : "○"} ${s.type}: ${s.title}`) }, null, 2)}</pre>}
  </>;
}
