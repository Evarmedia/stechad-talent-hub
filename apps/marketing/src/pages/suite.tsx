import { ArrowRight, BadgeCheck, Briefcase, Globe2, Handshake, Lock, Mail, MapPin, Phone, Users, Wallet } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import LogoStrip from '../components/LogoStrip';
import DemoForm, { type Topic } from '../components/DemoForm';
import OpenJobs from '../OpenJobs';
import PlanCatalog, { PricingFAQ } from '../components/PlanCatalog';
import { BrowserFrame, CheckItem, Section, SmartLink } from '../components/ui';
import { eyebrow, primaryButton, quietButton, textLink, wrap } from '../components/styles';
import { usePage } from '../lib/page';
import { hrModules } from '../content/hr';
import { about, brand, careers, contact, offices, pricing, products, security, suite, type Product, type ProductKey } from '../content/site';
import { appLink, type HostConfig } from '../hosts';

const icons: Record<ProductKey, typeof Users> = { hr: Users, crm: Handshake, finance: Wallet, projects: Briefcase };
const notifyHref = (product: Product) => `mailto:${brand.email}?subject=${encodeURIComponent(`Tell me when ${brand.suite} ${product.name} launches`)}`;
const start = (config: HostConfig) => appLink(config, '/get-started?product=hr');

function PageHero({ id, kicker, title, lead, children }: { id: string; kicker: string; title: string; lead: string; children?: React.ReactNode }) {
  return <section aria-labelledby={id} className={`${wrap} py-16 md:py-24`}>
    <div className="m-enter max-w-3xl"><p className={eyebrow}>{kicker}</p><h1 id={id} className="mt-4 font-montserrat text-4xl font-extrabold leading-tight tracking-tight text-text-main md:text-6xl">{title}</h1><p className="mt-6 text-lg leading-relaxed text-text-muted">{lead}</p>{children}</div>
  </section>;
}

function ProductCard({ product }: { product: Product }) {
  const Icon = icons[product.key];
  const body = <><Icon className="h-7 w-7 text-primary" aria-hidden /><h3 className="mt-5 font-montserrat text-xl font-bold text-text-main">{product.name}</h3><p className="mt-2 text-text-muted">{product.summary}</p>
    <p className={`mt-5 text-sm font-semibold ${product.available ? 'text-primary' : 'text-text-muted'}`}>{product.available ? <span className="inline-flex items-center gap-1">Explore {brand.hr} <ArrowRight className="h-4 w-4" aria-hidden /></span> : 'Coming soon'}</p></>;
  return product.available
    ? <SmartLink to={`/${product.key}`} className="m-lift block rounded-xl border border-primary bg-background p-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{body}</SmartLink>
    : <SmartLink to={`/${product.key}`} className="m-lift block rounded-xl border border-border bg-background p-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{body}</SmartLink>;
}

// The suite in one picture: one organization, each product on its own line.
function OrganizationDiagram() {
  return <div aria-hidden className="relative mx-auto w-full max-w-md rounded-2xl border border-border bg-muted p-6">
    <div className="rounded-xl bg-primary px-5 py-4 text-white shadow-sm"><p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/75">Your organization</p><p className="mt-1 font-montserrat text-lg font-bold">One account · one team · one billing page</p></div>
    <div className="ml-6 border-l-2 border-dashed border-primary/40 pl-6 pt-2">
      {products.map((product) => { const Icon = icons[product.key]; return <div key={product.key} className="relative mt-4 flex items-center gap-3 rounded-lg border border-border bg-background px-4 py-3">
        <span className="absolute -left-6 top-1/2 h-0.5 w-6 bg-primary/40" /><Icon className={`h-5 w-5 ${product.available ? 'text-primary' : 'text-text-muted'}`} />
        <span className="font-semibold text-text-main">{product.name}</span><span className={`ml-auto rounded-full px-2.5 py-0.5 text-xs font-semibold ${product.available ? 'bg-primary/10 text-primary' : 'bg-muted text-text-muted'}`}>{product.available ? 'Live' : 'Soon'}</span>
      </div>; })}
    </div>
  </div>;
}

function SuiteCallToAction({ config }: { config: HostConfig }) {
  return <Section tone="brand">
    <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
      <div><h2 className="max-w-2xl font-montserrat text-3xl font-extrabold tracking-tight text-white md:text-4xl">Start with HR today.</h2><p className="mt-3 text-lg text-white/85">Free for up to 5 people. No card needed.</p></div>
      <div className="flex flex-wrap gap-3"><a className="m-press inline-flex min-h-11 items-center justify-center rounded-md bg-white px-5 py-2.5 text-sm font-semibold text-primary hover:bg-white/90" href={start(config)}>Start free</a><SmartLink className="m-press inline-flex min-h-11 items-center justify-center rounded-md border border-white/70 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10" to="/hr/demo">Request a demo</SmartLink></div>
    </div>
  </Section>;
}

export function SuiteHome({ config }: { config: HostConfig }) {
  usePage(`${brand.suite} | Business software for growing teams`, suite.lead);
  return <>
    <section aria-labelledby="suite-title" className={`${wrap} grid items-center gap-14 py-16 md:py-24 lg:grid-cols-[1.15fr_1fr]`}>
      <div className="m-enter">
        <p className={eyebrow}>{brand.suite}</p>
        <h1 id="suite-title" className="mt-5 font-montserrat text-5xl font-extrabold leading-[1.05] tracking-tight text-text-main md:text-6xl">{suite.title}</h1>
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-text-muted">{suite.lead}</p>
        <div className="mt-9 flex flex-wrap gap-3"><a className={primaryButton} href={start(config)}>Start free with HR <ArrowRight className="h-4 w-4" aria-hidden /></a><SmartLink className={quietButton} to="/hr/demo">Request a demo</SmartLink></div>
      </div>
      <div className="m-enter"><OrganizationDiagram /></div>
    </section>
    <Section id="products" tone="muted" title="Products" lead="HR is ready today. CRM, Finance and Projects are in development and will use the same organization.">
      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{products.map((product) => <ProductCard key={product.key} product={product} />)}</div>
    </Section>
    <Section id="hr" title="STECHAD HR: people, time off and hiring in one place">
      <div className="mt-10 grid items-center gap-12 lg:grid-cols-[1.3fr_1fr]">
        <BrowserFrame src="/marketing/hr-workspace.png" alt="The STECHAD HR approvals queue for a demo company." />
        <div><ul className="space-y-3 text-text-muted">{hrModules.map((module) => <CheckItem key={module.key}><span className="font-semibold text-text-main">{module.name}.</span> {module.summary}</CheckItem>)}</ul>
          <div className="mt-8 flex flex-wrap gap-3"><SmartLink className={primaryButton} to="/hr">Explore {brand.hr}</SmartLink><SmartLink className={quietButton} to="/hr/pricing">See pricing</SmartLink></div></div>
      </div>
    </Section>
    <Section id="account" tone="muted" title={suite.accountTitle}>
      <div className="mt-10 grid gap-10 md:grid-cols-3">{suite.account.map((point) => <div key={point.title} className="border-t-2 border-primary pt-6"><h3 className="font-montserrat text-xl font-bold text-text-main">{point.title}</h3><p className="mt-2 leading-relaxed text-text-muted">{point.body}</p></div>)}</div>
    </Section>
    <Section id="trust" title={suite.trustTitle}>
      <div className="mt-8 grid gap-10 lg:grid-cols-2"><ul className="space-y-4 text-lg text-text-muted">{suite.trust.map((item) => <CheckItem key={item}>{item}</CheckItem>)}</ul>
        <p className="text-text-muted lg:pt-1">{security.lead} <SmartLink className={textLink} to="/security">Read how security works</SmartLink>.</p></div>
    </Section>
    <SuiteCallToAction config={config} />
  </>;
}

export function ProductsPage({ config }: { config: HostConfig }) {
  usePage(`Products | ${brand.suite}`, 'STECHAD HR is available now. CRM, Finance and Projects are coming soon.');
  return <>
    <PageHero id="products-title" kicker="Products" title="One organization, a product for each part of the business." lead="Every product uses the same sign-in, team and billing page. Start with HR; the others join the same workspace when they launch." />
    <section aria-label="STECHAD HR" className="bg-muted"><div className={`${wrap} grid items-center gap-12 py-16 md:py-20 lg:grid-cols-[1fr_1.25fr]`}>
      <div><p className={eyebrow}>Available now</p><h2 className="mt-3 font-montserrat text-3xl font-extrabold text-text-main md:text-4xl">{brand.hr}</h2><p className="mt-4 text-lg leading-relaxed text-text-muted">{products[0].summary} {products[0].detail}</p>
        <div className="mt-8 flex flex-wrap gap-3"><SmartLink className={primaryButton} to="/hr">Explore HR</SmartLink><SmartLink className={quietButton} to="/hr/pricing">Pricing</SmartLink></div></div>
      <BrowserFrame src="/marketing/hr-workspace.png" alt="The STECHAD HR approvals queue for a demo company." />
    </div></section>
    <Section title="Coming soon">
      <div className="mt-10 grid gap-5 md:grid-cols-3">{products.filter((product) => !product.available).map((product) => { const Icon = icons[product.key]; return <div key={product.key} className="rounded-xl border border-border p-6">
        <Icon className="h-7 w-7 text-text-muted" aria-hidden /><h3 className="mt-5 font-montserrat text-xl font-bold text-text-main">{product.name}</h3><p className="mt-2 text-text-muted">{product.summary}</p>
        <a className={`${textLink} mt-5 inline-block py-2 text-sm`} href={notifyHref(product)}>Tell me when it launches</a>
      </div>; })}</div>
    </Section>
    <SuiteCallToAction config={config} />
  </>;
}

export function PricingPage({ config }: { config: HostConfig }) {
  usePage(`Pricing | ${brand.suite}`, pricing.lead);
  return <>
    <PageHero id="pricing-title" kicker="Pricing" title={pricing.title} lead={pricing.lead} />
    <section aria-labelledby="hr-plans-title" className={`${wrap} pb-16 md:pb-24`}>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6"><div><h2 id="hr-plans-title" className="font-montserrat text-3xl font-extrabold text-text-main">{brand.hr}</h2><p className="mt-2 text-text-muted">{products[0].summary}</p></div><SmartLink className={`${textLink} py-2`} to="/hr/features">See HR features</SmartLink></div>
      <PlanCatalog config={config} />
    </section>
    <Section tone="muted" title="Other products" lead="Prices for CRM, Finance and Projects will be listed here when they launch.">
      <div className="mt-8 grid gap-5 md:grid-cols-3">{products.filter((product) => !product.available).map((product) => <div key={product.key} className="rounded-xl border border-border bg-background p-6"><h3 className="font-montserrat text-lg font-bold text-text-main">{product.name}</h3><p className="mt-1 text-sm text-text-muted">Coming soon</p><a className={`${textLink} mt-4 inline-block py-2 text-sm`} href={notifyHref(product)}>Tell me when it launches</a></div>)}</div>
    </Section>
    <section aria-labelledby="faq-title"><div className={`${wrap} py-16 md:py-24`}><PricingFAQ /></div></section>
  </>;
}

export function SecurityPage() {
  usePage(`Security | ${brand.suite}`, security.lead);
  return <>
    <PageHero id="security-title" kicker="Security" title={security.title} lead={security.lead} />
    <section aria-label="How security works" className="bg-muted"><div className={`${wrap} grid gap-6 py-16 md:grid-cols-2 md:py-20 lg:grid-cols-3`}>
      {security.sections.map((item) => <div key={item.title} className="rounded-xl border border-border bg-background p-6"><Lock className="h-6 w-6 text-primary" aria-hidden /><h2 className="mt-4 font-montserrat text-lg font-bold text-text-main">{item.title}</h2><p className="mt-2 leading-relaxed text-text-muted">{item.body}</p></div>)}
    </div></section>
    <Section title="Questions about security?" lead={<>Write to <a className={textLink} href={`mailto:${brand.email}`}>{brand.email}</a> or <SmartLink className={textLink} to="/contact?topic=sales">send us a question</SmartLink>.</>} />
  </>;
}

export function AboutPage({ config }: { config: HostConfig }) {
  usePage(`About | ${brand.suite}`, about.lead);
  return <>
    <PageHero id="about-title" kicker="About" title={about.title} lead={about.lead} />
    <section aria-label="What we believe" className="bg-muted"><div className={`${wrap} grid gap-10 py-16 md:grid-cols-3 md:py-20`}>
      {about.points.map((point) => <div key={point.title} className="border-t-2 border-primary pt-6"><h2 className="font-montserrat text-xl font-bold text-text-main">{point.title}</h2><p className="mt-2 leading-relaxed text-text-muted">{point.body}</p></div>)}
    </div></section>
    <LogoStrip />
    <Section title="Where to find us">
      <div className="mt-8 grid gap-6 md:grid-cols-2">{offices.map((office) => <address key={office.name} className="rounded-xl border border-border p-6 not-italic"><p className="font-montserrat text-lg font-bold text-text-main">{office.name}</p><p className="mt-3 flex items-start gap-2 text-text-muted"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />{office.address}</p><p className="mt-2 flex items-center gap-2 text-text-muted"><Phone className="h-4 w-4 text-primary" aria-hidden />{office.phone}</p></address>)}</div>
      <div className="mt-10 flex flex-wrap gap-3"><SmartLink className={primaryButton} to="/careers">Work with us</SmartLink><SmartLink className={quietButton} to="/contact">Contact us</SmartLink></div>
    </Section>
    <SuiteCallToAction config={config} />
  </>;
}

export function ContactPage() {
  usePage(`Contact | ${brand.suite}`, contact.lead);
  const [query] = useSearchParams();
  const topic: Topic = query.get('topic') === 'sales' ? 'sales' : 'demo';
  const product = ['hr', 'crm', 'finance', 'projects'].includes(query.get('product') || '') ? query.get('product') : 'hr';
  return <section aria-labelledby="contact-title" className={`${wrap} grid gap-12 py-16 md:py-20 lg:grid-cols-[1fr_1.2fr]`}>
    <div className="m-enter"><p className={eyebrow}>Contact</p><h1 id="contact-title" className="mt-4 font-montserrat text-4xl font-extrabold tracking-tight text-text-main md:text-5xl">{contact.title}</h1><p className="mt-6 text-lg leading-relaxed text-text-muted">{contact.lead}</p>
      <p className="mt-8 flex items-center gap-2"><Mail className="h-4 w-4 text-primary" aria-hidden /><a className={textLink} href={`mailto:${brand.email}`}>{brand.email}</a></p>
      <div className="mt-8 space-y-6">{offices.map((office) => <address key={office.name} className="not-italic text-text-muted"><p className="font-semibold text-text-main">{office.name}</p><p className="mt-1">{office.address}</p><p className="mt-1">{office.phone}</p></address>)}</div></div>
    <DemoForm key={`${topic}-${product}`} product={product} initialTopic={topic} chooseTopic />
  </section>;
}

export function CareersPage({ config }: { config: HostConfig }) {
  usePage(`Careers | ${brand.suite}`, careers.lead);
  const pointIcons = [BadgeCheck, Globe2, Lock];
  return <section className={`${wrap} grid items-start gap-12 py-16 md:grid-cols-2 md:py-20`} aria-labelledby="careers-title">
    <div className="m-enter">
      <p className={eyebrow}>{careers.eyebrow}</p>
      <h1 id="careers-title" className="mt-4 font-montserrat text-4xl font-extrabold leading-tight tracking-tight text-text-main md:text-5xl">{careers.title}</h1>
      <p className="mt-6 text-lg leading-relaxed text-text-muted">{careers.lead}</p>
      <ul className="mt-6 space-y-3">{careers.points.map((point, index) => { const Icon = pointIcons[index % pointIcons.length]; return <li key={point} className="flex gap-3 text-text-muted"><Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />{point}</li>; })}</ul>
      <a className={`${primaryButton} mt-8`} href={appLink(config, '/talent-signup')}>Join as talent</a>
    </div>
    <div className="rounded-xl border border-border bg-background p-6">
      <h2 className="font-semibold text-text-main">Ways to work with us</h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">{careers.roles.map((role) => <li key={role} className="rounded-md border border-border bg-muted p-4 text-sm font-medium text-text-main">{role}</li>)}</ul>
      <OpenJobs config={config} />
    </div>
  </section>;
}

export function ComingSoonPage({ product }: { product: Product }) {
  usePage(`${product.name} | ${brand.suite}`, `${brand.suite} ${product.name} is coming soon.`);
  return <section className={`${wrap} max-w-3xl py-24 text-center`} aria-labelledby="soon-title">
    <p className={eyebrow}>{brand.suite} {product.name}</p>
    <h1 id="soon-title" className="mt-4 font-montserrat text-4xl font-extrabold tracking-tight text-text-main md:text-5xl">{product.name} is coming soon</h1>
    <p className="mx-auto mt-4 max-w-xl text-lg text-text-muted">{product.summary} It will use the same account and organization as HR.</p>
    <div className="mt-8 flex flex-wrap justify-center gap-3"><a className={quietButton} href={notifyHref(product)}>Tell me when it launches</a><SmartLink className={primaryButton} to="/hr">Start with HR today</SmartLink></div>
  </section>;
}

export function NotFoundPage() {
  usePage(`Page not found | ${brand.suite}`, '', { noindex: true });
  return <section className={`${wrap} max-w-3xl py-24 text-center`}><h1 className="font-montserrat text-4xl font-extrabold text-text-main">Page not found</h1><p className="mt-4 text-text-muted">The page you asked for doesn’t exist.</p><SmartLink className={`${primaryButton} mt-8`} to="/">Go to the home page</SmartLink></section>;
}
