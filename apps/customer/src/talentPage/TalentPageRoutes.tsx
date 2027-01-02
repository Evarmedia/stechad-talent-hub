import { useEffect, useState, type CSSProperties } from "react";
import { Link, useParams } from "react-router-dom";
import LoadingScreen from "@stechad/ui/LoadingScreen";
import { getErrorMessage } from "@stechad/platform-client/errors";
import JoinPanel from "./JoinPanel";
import PublicTalentPage from "./PublicTalentPage";
import RichText from "./RichText";
import { isNotFound, loadJob, loadPage, roleMeta, type PublicJob, type PublicPage } from "./api";
import { formBox } from "./sectionStyles";
import { TP_RESET, pageLook } from "./themes";

// The browser sets the title, description and image here; link-preview bots get them from the backend (see scripts/htaccess.mjs).
function setMeta(key: string, content: string | null, attribute: "name" | "property" = "name") {
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  if (content === null) { tag?.remove(); return; }
  if (!tag) { tag = document.createElement("meta"); tag.setAttribute(attribute, key); document.head.appendChild(tag); }
  tag.content = content;
}
function setCanonical(href: string | null) {
  let tag = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (href === null) { tag?.remove(); return; }
  if (!tag) { tag = document.createElement("link"); tag.rel = "canonical"; document.head.appendChild(tag); }
  tag.href = href;
}
const plain = (text = "") => text.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*_#>-]/g, "").replace(/\s+/g, " ").trim().slice(0, 160);
function usePageMeta(page: PublicPage | null, title: string, description?: string) {
  useEffect(() => {
    if (!page) return;
    const hero = page.content.sections.find((section) => section.type === "hero");
    const text = description || (hero?.body_rich ? hero.body?.replace(/\s+/g, " ").trim().slice(0, 160) : plain(hero?.body)) || `Join ${page.organization.name}'s talent pool.`;
    document.title = title;
    setMeta("description", text);
    setMeta("robots", page.hide_from_search ? "noindex" : null);
    setMeta("og:title", title, "property"); setMeta("og:description", text, "property");
    setMeta("og:image", hero?.image_url ? new URL(hero.image_url, window.location.origin).href : null, "property");
    setCanonical(window.location.origin + window.location.pathname); // without invite codes and campaign tags
    return () => { setCanonical(null); for (const [key, attribute] of [["robots", "name"], ["og:title", "property"], ["og:description", "property"], ["og:image", "property"]] as const) setMeta(key, null, attribute); };
  }, [page, title, description]);
}

function useLoaded<T>(load: () => Promise<T>, key: string) {
  const [state, setState] = useState<{ key: string; data?: T; missing?: boolean; error?: string }>({ key: "" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    load().then((data) => live && setState({ key, data }))
      .catch((error) => live && setState(isNotFound(error) ? { key, missing: true } : { key, error: getErrorMessage(error, "We couldn't load this page.") }));
    return () => { live = false; };
    // The key names everything load reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);
  return { ...(state.key === key ? state : {}), loading: state.key !== key, retry: () => { setState({ key: "" }); setAttempt((n) => n + 1); } };
}

function Unavailable({ message, retry }: { message?: string; retry?: () => void }) {
  useEffect(() => { document.title = "Page not available | STECHAD"; }, []);
  return <main className="flex min-h-screen items-center justify-center bg-muted px-4">
    <section className="w-full max-w-md space-y-4 rounded-lg border border-border bg-background p-6 text-center shadow-smooth">
      <h1 className="text-xl font-semibold">{message ? "We couldn't load this page" : "This page isn't available"}</h1>
      <p className="text-sm text-text-muted">{message || "The organization may have taken it down, or the link may be wrong. Ask them for a new link."}</p>
      {retry ? <button type="button" className="font-semibold text-primary underline" onClick={retry}>Try again</button> : <a className="font-semibold text-primary underline" href="/">Go to STECHAD</a>}
    </section>
  </main>;
}

export function TalentPageScreen() {
  const { slug = "" } = useParams();
  const page = useLoaded(() => loadPage(slug), slug);
  const job = new URLSearchParams(window.location.search).get("job");
  usePageMeta(page.data ?? null, page.data ? `Join ${page.data.organization.name}'s talent pool` : "Talent pool");
  // A shared link may point straight at the sign-up (#join); scroll there once the page has drawn.
  useEffect(() => { if (page.data && window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView(); }, [page.data]);
  if (page.loading) return <LoadingScreen label="Loading" />;
  if (page.missing) return <Unavailable />;
  if (!page.data) return <Unavailable message={page.error} retry={page.retry} />;
  const role = job ? page.data.roles.find((row) => row.job_id === job) : undefined;
  return <PublicTalentPage page={page.data} signup={<JoinPanel slug={page.data.organization.slug} organizationName={page.data.organization.name} jobId={role?.job_id ?? null} jobTitle={role?.title} />} />;
}

const list = (title: string, values?: string[] | null) => values?.length ? <div><h2 className="text-lg font-semibold">{title}</h2><ul className="mt-2 list-disc space-y-1 pl-5">{values.map((value, index) => <li key={index}>{value}</li>)}</ul></div> : null;
function JobBody({ job, muted }: { job: PublicJob; muted: CSSProperties }) {
  const facts = [["Experience", job.experience_level], ["Duration", job.duration], ["Pay", job.salary], ["Openings", job.openings ? String(job.openings) : null], ["Apply by", job.deadline ? new Date(job.deadline).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }) : null]].filter(([, value]) => value);
  return <div className="space-y-8">
    {facts.length > 0 && <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">{facts.map(([name, value]) => <div key={name}><dt className="text-xs uppercase tracking-wide" style={muted}>{name}</dt><dd className="mt-1 font-medium capitalize">{value}</dd></div>)}</dl>}
    <RichText text={job.description} className="space-y-3 leading-relaxed" />
    {job.skills_required?.length ? <div><h2 className="text-lg font-semibold">Skills</h2><ul className="mt-2 flex flex-wrap gap-2">{job.skills_required.map((skill) => <li key={skill} className="rounded-[var(--tp-pill)] border border-[var(--tp-line)] px-3 py-1 text-sm">{skill}</li>)}</ul></div> : null}
    {list("What you'll do", job.responsibilities)}
    {list("What you need", job.requirements)}
  </div>;
}

export function TalentJobScreen() {
  const { slug = "", jobId = "" } = useParams();
  const page = useLoaded(() => loadPage(slug), slug);
  const job = useLoaded(() => loadJob(slug, jobId), `${slug}/${jobId}`);
  const title = job.data && page.data ? `${job.data.job.title} · ${page.data.organization.name}` : "Open role";
  usePageMeta(page.data ?? null, title, job.data ? plain(job.data.job.description || "") : undefined);
  if (page.loading || job.loading) return <LoadingScreen label="Loading" />;
  if (page.missing) return <Unavailable />;
  if (!page.data) return <Unavailable message={page.error} retry={page.retry} />;
  const { theme, colors, style } = pageLook(page.data.content);
  const muted = { color: theme.muted };
  // The sign-up form keeps its own styles here, on this page's ground.
  const form = page.data.content.sections.find((section) => section.type === "signup")?.form;
  const panel = formBox({ type: "signup", form }, theme, colors).style;
  const h: CSSProperties = { fontFamily: theme.heading, letterSpacing: theme.tracking ?? "-0.02em", overflowWrap: theme.tracking ? "anywhere" : undefined };
  const back = <Link to={`/talent/${slug}`} className="text-sm font-semibold underline-offset-2 hover:underline" style={{ color: "var(--tp-accent)" }}>← {page.data.organization.name}</Link>;
  return <div className="tp min-h-screen" style={style}><style>{TP_RESET}</style>
    <main className="mx-auto max-w-5xl px-6 py-12 sm:py-16">
      {back}
      {!job.data ? <div className="mt-10 max-w-xl space-y-3"><h1 className="text-3xl font-semibold" style={h}>This role is no longer open</h1><p style={muted}>It may have been filled or closed. Join the talent pool to hear when the next one opens.</p><Link to={`/talent/${slug}#join`} className="inline-block font-semibold underline" style={{ color: "var(--tp-accent)" }}>Join {page.data.organization.name}'s talent pool</Link></div>
        : <div className="mt-8 grid gap-12 lg:grid-cols-[1fr_380px]">
          <article>
            <h1 className="text-4xl font-semibold leading-tight" style={h}>{job.data.job.title}</h1>
            {roleMeta(job.data.job) && <p className="mt-2" style={muted}>{roleMeta(job.data.job)}</p>}
            <div className="mt-10"><JobBody job={job.data.job} muted={muted} /></div>
          </article>
          <aside id="join" aria-labelledby="tp-apply" className="h-fit border p-6 lg:sticky lg:top-6" style={panel}>
            <h2 id="tp-apply" className="text-xl font-semibold" style={h}>Join the talent pool to apply</h2>
            <p className="mb-6 mt-1 text-sm text-[var(--tp-muted)]">{page.data.organization.name} hires for this role from its talent pool.</p>
            <JoinPanel slug={page.data.organization.slug} organizationName={page.data.organization.name} jobId={job.data.job.job_id} jobTitle={job.data.job.title} />
          </aside>
        </div>}
    </main>
    <footer className="border-t px-6 py-8 text-center text-xs" style={{ borderColor: theme.line, color: theme.muted }}>{page.data.organization.name} · Talent pool powered by STECHAD</footer>
  </div>;
}
