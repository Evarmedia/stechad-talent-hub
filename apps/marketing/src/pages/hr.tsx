import { ArrowRight, Bot, FileScan, MessageSquareText, PenLine } from 'lucide-react';
import { useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import DemoForm from '../components/DemoForm';
import PlanCatalog, { PricingFAQ } from '../components/PlanCatalog';
import { BrowserFrame, CheckItem, Section, SmartLink } from '../components/ui';
import { eyebrow, primaryButton, quietButton, textLink, wrap } from '../components/styles';
import { usePage } from '../lib/page';
import { hrAi, hrExtras, hrHome, hrModules, moduleByKey, type AIGroupKey, type HRModule } from '../content/hr';
import { brand, pricing, suite } from '../content/site';
import { appLink, type HostConfig } from '../hosts';

const start = (config: HostConfig) => appLink(config, '/get-started?product=hr');

export function HRCallToAction({ config, title = 'Try STECHAD HR with your team.' }: { config: HostConfig; title?: string }) {
  return <Section tone="brand">
    <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
      <div><h2 className="max-w-2xl font-montserrat text-3xl font-extrabold tracking-tight text-white md:text-4xl">{title}</h2><p className="mt-3 text-lg text-white/85">{hrHome.pricingNote}</p></div>
      <div className="flex flex-wrap gap-3">
        <a className="m-press inline-flex min-h-11 items-center justify-center rounded-md bg-white px-5 py-2.5 text-sm font-semibold text-primary hover:bg-white/90" href={start(config)}>Start free</a>
        <SmartLink className="m-press inline-flex min-h-11 items-center justify-center rounded-md border border-white/70 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10" to="/hr/demo">Request a demo</SmartLink>
      </div>
    </div>
  </Section>;
}

// One module at a time, chosen by the visitor; nothing changes on its own.
function ModuleExplorer() {
  const [active, setActive] = useState<HRModule>(hrModules[0]);
  return <Section id="modules" tone="muted" title="Everything HR does, in one workspace" lead="Six modules share one record per person, one approvals queue and one set of roles.">
    <div className="mt-10 grid gap-8 lg:grid-cols-[18rem_1fr]">
      <div role="tablist" aria-label="HR modules" aria-orientation="vertical" className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
        {hrModules.map((module) => { const selected = module.key === active.key; return <button key={module.key} type="button" role="tab" id={`tab-${module.key}`} aria-selected={selected} aria-controls="module-panel" onClick={() => setActive(module)} onKeyDown={(event) => {
          const index = hrModules.indexOf(module), step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 0;
          if (!step) return; event.preventDefault(); const next = hrModules[(index + step + hrModules.length) % hrModules.length]; setActive(next); document.getElementById(`tab-${next.key}`)?.focus();
        }} tabIndex={selected ? 0 : -1} className={`m-press shrink-0 rounded-lg border px-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:w-full ${selected ? 'border-primary bg-background shadow-sm' : 'border-transparent hover:border-border hover:bg-background/70'}`}>
          <span className={`block font-semibold ${selected ? 'text-primary' : 'text-text-main'}`}>{module.name}</span>
          <span className="mt-0.5 hidden text-sm text-text-muted lg:block">{module.summary}</span>
        </button>; })}
      </div>
      <div id="module-panel" role="tabpanel" aria-labelledby={`tab-${active.key}`}>
        <BrowserFrame key={active.key} src={active.image} alt={active.imageAlt} />
        <div className="mt-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <p className="max-w-2xl text-lg leading-relaxed text-text-muted"><span className="font-semibold text-text-main">{active.title}</span> {active.lead}</p>
          <SmartLink className={`${textLink} inline-flex shrink-0 items-center gap-1 py-2`} to={`/hr/features/${active.key}`}>More about {active.name} <ArrowRight className="h-4 w-4" aria-hidden /></SmartLink>
        </div>
      </div>
    </div>
  </Section>;
}

const aiIcons: Record<AIGroupKey, typeof Bot> = { ask: MessageSquareText, assistant: Bot, drafts: PenLine, documents: FileScan };

// The four kinds of AI help, each linking to its part of /hr/ai.
function AIOverview() {
  return <Section id="ai" title={hrAi.homeTitle} lead={`${hrAi.lead} ${hrAi.homeLead}`}>
    <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{hrAi.groups.map((group) => { const Icon = aiIcons[group.key]; return <SmartLink key={group.key} to={`/hr/ai#${group.key}`} className="m-lift group flex flex-col rounded-xl border border-border bg-background p-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon className="h-5 w-5" aria-hidden /></span>
      <h3 className="mt-5 font-montserrat text-lg font-bold text-text-main">{group.name}</h3>
      <p className="mt-2 flex-1 text-text-muted">{group.summary}</p>
      <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-primary">How it works <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden /></span>
    </SmartLink>; })}</div>
    <p className="mt-8 text-sm text-text-muted">{hrAi.trust[0]} <SmartLink className={textLink} to="/hr/ai">See all AI features</SmartLink></p>
  </Section>;
}

export function HRHome({ config }: { config: HostConfig }) {
  usePage(`${brand.hr} | HR software for growing teams`, hrHome.lead);
  return <>
    <section aria-labelledby="hr-title" className="overflow-hidden">
      <div className={`${wrap} pt-16 text-center md:pt-24`}>
        <div className="m-enter mx-auto max-w-4xl">
          <p className={eyebrow}>{brand.hr}</p>
          <h1 id="hr-title" className="mt-5 font-montserrat text-5xl font-extrabold leading-[1.05] tracking-tight text-text-main md:text-7xl">{hrHome.title}</h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-text-muted md:text-xl">{hrHome.lead}</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3"><a className={primaryButton} href={start(config)}>Start free <ArrowRight className="h-4 w-4" aria-hidden /></a><SmartLink className={quietButton} to="/hr/demo">Request a demo <ArrowRight className="h-4 w-4" aria-hidden /></SmartLink></div>
          <p className="mt-4 text-sm text-text-muted">{hrHome.pricingNote}</p>
        </div>
        <div className="m-enter mx-auto mt-14 max-w-5xl"><div><BrowserFrame src="/marketing/hr-workspace.png" alt={hrHome.imageAlt} priority /></div></div>
      </div>
    </section>
    <ModuleExplorer />
    <AIOverview />
    <Section id="outcomes" title={hrHome.outcomesTitle}>
      <div className="mt-10 grid gap-10 md:grid-cols-3">{hrHome.outcomes.map((item, index) => <div key={item.title} className="border-t-2 border-primary pt-6"><p className="font-montserrat text-sm font-bold text-primary">0{index + 1}</p><h3 className="mt-2 font-montserrat text-xl font-bold text-text-main">{item.title}</h3><p className="mt-2 leading-relaxed text-text-muted">{item.body}</p></div>)}</div>
      <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{hrExtras.map((item) => <div key={item.title} className="rounded-lg border border-border p-5"><h3 className="font-semibold text-text-main">{item.title}</h3><p className="mt-1 text-sm text-text-muted">{item.body}</p></div>)}</div>
    </Section>
    <Section id="start" tone="muted" title="Up and running the same day">
      <div className="mt-10 grid gap-12 lg:grid-cols-2">
        <ol className="space-y-6">{hrHome.steps.map((step, index) => <li key={step.title} className="flex gap-4"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary font-montserrat font-bold text-white">{index + 1}</span><div><h3 className="font-semibold text-text-main">{step.title}</h3><p className="mt-1 text-text-muted">{step.body}</p></div></li>)}</ol>
        <div className="rounded-xl border border-border bg-background p-6">
          <h3 className="font-montserrat text-xl font-bold text-text-main">You stay in control</h3>
          <ul className="mt-5 space-y-3 text-text-muted">{suite.trust.map((item) => <CheckItem key={item}>{item}</CheckItem>)}</ul>
          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2"><SmartLink className={`${textLink} py-2`} to="/hr/pricing">See plans and prices</SmartLink><SmartLink className={`${textLink} py-2`} to="/security">How we protect your data</SmartLink></div>
        </div>
      </div>
    </Section>
    <HRCallToAction config={config} />
  </>;
}

export function HRFeatures({ config }: { config: HostConfig }) {
  usePage(`Features | ${brand.hr}`, 'People, attendance, leave, expenses, appraisals and recruitment in STECHAD HR.');
  return <>
    <section aria-labelledby="features-title" className={`${wrap} py-16 md:py-24`}>
      <div className="m-enter max-w-3xl"><p className={eyebrow}>Features</p><h1 id="features-title" className="mt-4 font-montserrat text-4xl font-extrabold tracking-tight text-text-main md:text-6xl">Six HR modules, one record per person.</h1><p className="mt-6 text-lg leading-relaxed text-text-muted">Turn on HR and every module is ready. Roles decide who sees what, and plans decide how much of the paid features you get.</p></div>
      <div className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-3">{hrModules.map((module) => <SmartLink key={module.key} to={`/hr/features/${module.key}`} className="m-lift m-zoom group block overflow-hidden rounded-xl border border-border bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <img src={module.image} alt="" width={1440} height={900} loading="lazy" className="aspect-[16/10] w-full border-b border-border object-cover object-left-top" />
        <div className="p-6"><h2 className="font-montserrat text-xl font-bold text-text-main">{module.name}</h2><p className="mt-2 text-text-muted">{module.summary}</p><span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary">See {module.name} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden /></span></div>
      </SmartLink>)}</div>
    </section>
    <Section tone="muted" title="Also in STECHAD HR">
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{hrExtras.map((item) => <div key={item.title} className="rounded-lg border border-border bg-background p-5"><h3 className="font-semibold text-text-main">{item.title}</h3><p className="mt-1 text-sm text-text-muted">{item.body}</p></div>)}</div>
    </Section>
    <HRCallToAction config={config} />
  </>;
}

export function HRModulePage({ config }: { config: HostConfig }) {
  const module = moduleByKey(useParams().module);
  usePage(module ? `${module.name} | ${brand.hr}` : `Features | ${brand.hr}`, module?.lead || '', { noindex: !module });
  if (!module) return <Navigate to="/hr/features" replace />;
  return <>
    <section aria-labelledby="module-title" className={`${wrap} py-16 md:py-20`}>
      <nav aria-label="Breadcrumb" className="text-sm text-text-muted"><SmartLink className="m-underline hover:text-primary" to="/hr/features">Features</SmartLink> <span aria-hidden>/</span> <span aria-current="page">{module.name}</span></nav>
      <div className="m-enter mt-6 grid items-center gap-12 lg:grid-cols-[1fr_1.25fr]">
        <div><p className={eyebrow}>{module.name}</p><h1 id="module-title" className="mt-4 font-montserrat text-4xl font-extrabold leading-tight tracking-tight text-text-main md:text-5xl">{module.title}</h1><p className="mt-6 text-lg leading-relaxed text-text-muted">{module.lead}</p>
          <div className="mt-8 flex flex-wrap gap-3"><a className={primaryButton} href={start(config)}>Start free</a><SmartLink className={quietButton} to="/hr/demo">Request a demo</SmartLink></div></div>
        <div><BrowserFrame src={module.image} alt={module.imageAlt} priority /></div>
      </div>
    </section>
    <Section tone="muted" title={`What ${module.name} does`}>
      <div className="mt-10 grid gap-x-10 gap-y-8 md:grid-cols-2">{module.points.map((point) => <div key={point.title} className="border-l-2 border-primary pl-5"><h3 className="font-montserrat text-lg font-bold text-text-main">{point.title}</h3><p className="mt-2 leading-relaxed text-text-muted">{point.body}</p></div>)}</div>
    </Section>
    <Section title="Who uses it">
      <div className="mt-8 grid gap-10 lg:grid-cols-2">
        <ul className="divide-y divide-border border-y border-border">{module.roles.map((role) => <li key={role.who} className="flex flex-wrap items-baseline justify-between gap-2 py-4"><span className="font-semibold text-text-main">{role.who}</span><span className="text-text-muted">{role.does}</span></li>)}</ul>
        <div><h3 className="font-semibold text-text-main">Related modules</h3><div className="mt-4 grid gap-4 sm:grid-cols-2">{module.related.map((key) => { const related = moduleByKey(key)!; return <SmartLink key={key} to={`/hr/features/${key}`} className="m-lift block rounded-lg border border-border p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="font-semibold text-text-main">{related.name}</span><span className="mt-1 block text-sm text-text-muted">{related.summary}</span></SmartLink>; })}</div></div>
      </div>
    </Section>
    <HRCallToAction config={config} title={`See ${module.name} with your own team.`} />
  </>;
}

// AI in STECHAD HR: one section per kind of help, then how records are handled.
export function HRAI({ config }: { config: HostConfig }) {
  usePage(`AI | ${brand.hr}`, hrAi.lead);
  return <>
    <section aria-labelledby="ai-title" className={`${wrap} flex items-center py-16 md:py-20 lg:min-h-[calc(100svh-var(--header-h))]`}>
      <div className="m-enter grid w-full items-center gap-12 lg:grid-cols-[1fr_1.25fr]">
        <div><p className={eyebrow}>AI in {brand.hr}</p><h1 id="ai-title" className="mt-4 font-montserrat text-4xl font-extrabold leading-tight tracking-tight text-text-main md:text-5xl">{hrAi.title}</h1><p className="mt-6 text-lg leading-relaxed text-text-muted">{hrAi.lead}</p>
          <div className="mt-8 flex flex-wrap gap-3"><a className={primaryButton} href={start(config)}>Start free</a><SmartLink className={quietButton} to="/hr/demo">Request a demo</SmartLink></div>
          <p className="mt-4 text-sm text-text-muted">{hrAi.homeLead} <SmartLink className={textLink} to="/hr/pricing">See pricing</SmartLink></p></div>
        <div><BrowserFrame src={hrAi.image} alt={hrAi.imageAlt} priority /></div>
      </div>
    </section>
    {hrAi.groups.map((group, index) => <Section key={group.key} id={group.key} tone={index % 2 ? undefined : 'muted'} title={group.title} lead={group.lead}>
      {group.image ? <div className="mt-10 grid items-start gap-10 lg:grid-cols-[1.25fr_1fr]">
        <BrowserFrame src={group.image} alt={group.imageAlt!} />
        <div className="space-y-6">{group.points.map((point) => <div key={point.title} className="border-l-2 border-primary pl-5"><h3 className="font-montserrat text-lg font-bold text-text-main">{point.title}</h3><p className="mt-1 leading-relaxed text-text-muted">{point.body}</p></div>)}</div>
      </div> : <div className="mt-10 grid gap-x-10 gap-y-8 md:grid-cols-2 lg:grid-cols-3">{group.points.map((point) => <div key={point.title} className="border-l-2 border-primary pl-5"><h3 className="font-montserrat text-lg font-bold text-text-main">{point.title}</h3><p className="mt-1 leading-relaxed text-text-muted">{point.body}</p></div>)}</div>}
    </Section>)}
    <Section id="trust" title={hrAi.trustTitle}>
      <ul className="mt-8 grid gap-4 text-text-muted md:grid-cols-2">{hrAi.trust.map((item) => <CheckItem key={item}>{item}</CheckItem>)}</ul>
      <p className="mt-8"><SmartLink className={`${textLink} py-2`} to="/security">How we protect your data</SmartLink></p>
    </Section>
    <HRCallToAction config={config} title="Try AI in STECHAD HR with your team." />
  </>;
}

export function HRPricing({ config }: { config: HostConfig }) {
  usePage(`Pricing | ${brand.hr}`, pricing.hrLead);
  return <>
    <section aria-labelledby="hr-pricing-title" className={`${wrap} py-16 md:py-20`}>
      <div className="m-enter max-w-3xl"><p className={eyebrow}>Pricing</p><h1 id="hr-pricing-title" className="mt-4 font-montserrat text-4xl font-extrabold tracking-tight text-text-main md:text-6xl">{pricing.hrTitle}</h1><p className="mt-6 text-lg leading-relaxed text-text-muted">{pricing.hrLead}</p></div>
      <PlanCatalog config={config} />
    </section>
    <section aria-labelledby="faq-title" className="bg-muted"><div className={`${wrap} py-16 md:py-24`}><PricingFAQ /></div></section>
    <HRCallToAction config={config} />
  </>;
}

export function HRDemo() {
  usePage(`Request a demo | ${brand.hr}`, 'Book a demo of STECHAD HR. A person replies within one working day.');
  return <section aria-labelledby="demo-title" className={`${wrap} grid gap-12 py-16 md:py-20 lg:grid-cols-[1fr_1.2fr]`}>
    <div className="m-enter"><p className={eyebrow}>Request a demo</p><h1 id="demo-title" className="mt-4 font-montserrat text-4xl font-extrabold tracking-tight text-text-main md:text-5xl">See STECHAD HR with your own questions.</h1>
      <p className="mt-6 text-lg leading-relaxed text-text-muted">Tell us about your team and what you want to see. We reply within one working day to arrange a time.</p>
      <ul className="mt-8 space-y-3 text-text-muted"><CheckItem>A walk through the modules your team would use</CheckItem><CheckItem>Help choosing a plan for your team size</CheckItem><CheckItem>Answers on setup, roles and moving your records in</CheckItem></ul>
      <p className="mt-8 text-sm text-text-muted">Rather try it yourself? HR Free needs no card. <SmartLink className={textLink} to="/hr/pricing">See plans</SmartLink>.</p></div>
    <DemoForm product="hr" />
  </section>;
}
