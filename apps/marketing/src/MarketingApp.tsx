import STECHADLogo from '@stechad/ui/STECHADLogo';
import { ArrowRight, BadgeCheck, Briefcase, Check, Globe2, Handshake, Lock, Mail, MapPin, Phone, Users, Wallet } from 'lucide-react';
import type { ReactNode } from 'react';
import { brand, careers, hr, offices, products, suite, type Product, type ProductKey } from './content';
import { appLink, hostConfig, siteLink, type HostConfig } from './hosts';
import { pageFor, type PageKey } from './routes';

const icons: Record<ProductKey, typeof Users> = { hr: Users, crm: Handshake, finance: Wallet, projects: Briefcase };
const primaryLink = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';
const quietLink = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-border bg-background px-5 py-2.5 text-sm font-semibold text-text-main transition hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';
const eyebrow = 'text-sm font-semibold uppercase tracking-[0.14em] text-primary';

function Header({ config }: { config: HostConfig }) {
  return <header className="border-b border-border bg-background">
    <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4">
      <a href={siteLink(config, '/')} className="flex items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={`${brand.suite} home`}>
        <STECHADLogo size={36} className="h-auto" /><span className="font-montserrat text-xl font-extrabold text-primary">{brand.suite}</span>
      </a>
      <nav aria-label="Main" className="flex flex-wrap items-center gap-1 text-sm font-medium">
        <a className="rounded-md px-3 py-2 text-text-main hover:text-primary" href={siteLink(config, '/hr')}>HR</a>
        <a className="rounded-md px-3 py-2 text-text-main hover:text-primary" href={siteLink(config, '/careers')}>Careers</a>
        <a className="rounded-md px-3 py-2 text-text-main hover:text-primary" href={appLink(config, '/login')}>Sign in</a>
        <a className={primaryLink} href={appLink(config, '/get-started?product=hr')}>Start free</a>
      </nav>
    </div>
  </header>;
}

function Footer({ config }: { config: HostConfig }) {
  return <footer className="border-t border-border bg-muted">
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm text-text-muted md:grid-cols-3">
      <div className="space-y-2"><p className="font-montserrat text-base font-bold text-text-main">{brand.suite}</p><p>{brand.tagline}</p>
        <p className="flex items-center gap-2"><Mail className="h-4 w-4 text-primary" aria-hidden /><a className="hover:text-primary" href={`mailto:${brand.email}`}>{brand.email}</a></p></div>
      {offices.map((office) => <address key={office.name} className="space-y-2 not-italic"><p className="font-semibold text-text-main">{office.name}</p>
        <p className="flex items-center gap-2"><Phone className="h-4 w-4 text-primary" aria-hidden />{office.phone}</p>
        <p className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />{office.address}</p></address>)}
    </div>
    <div className="mx-auto flex max-w-6xl flex-wrap gap-4 px-4 pb-8 text-sm text-text-muted"><a className="hover:text-primary" href={siteLink(config, '/hr')}>{brand.hr}</a><a className="hover:text-primary" href={siteLink(config, '/careers')}>Careers</a><a className="hover:text-primary" href={appLink(config, '/login')}>Sign in</a></div>
  </footer>;
}

function ProductCard({ product, config }: { product: Product; config: HostConfig }) {
  const Icon = icons[product.key];
  const body = <><Icon className="h-6 w-6 text-primary" aria-hidden /><h3 className="mt-4 font-montserrat text-lg font-bold text-text-main">{product.name}</h3>
    <p className="mt-2 text-sm leading-relaxed text-text-muted">{product.summary}</p>
    <p className={`mt-4 text-sm font-semibold ${product.available ? 'text-primary' : 'text-text-muted'}`}>{product.available ? <span className="inline-flex items-center gap-1">Explore {product.name} <ArrowRight className="h-4 w-4" aria-hidden /></span> : 'Coming soon'}</p></>;
  return product.available
    ? <a href={siteLink(config, `/${product.key}`)} className="block rounded-lg border border-border bg-background p-6 transition hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{body}</a>
    : <div className="rounded-lg border border-border bg-background p-6" aria-disabled="true">{body}</div>;
}

function SuitePage({ config }: { config: HostConfig }) {
  return <>
    <section className="mx-auto max-w-6xl px-4 py-16 md:py-24" aria-labelledby="suite-title">
      <p className={eyebrow}>{brand.suite} suite</p>
      <h1 id="suite-title" className="mt-4 max-w-3xl font-montserrat text-4xl font-extrabold leading-tight text-text-main md:text-5xl">{suite.title}</h1>
      <p className="mt-6 max-w-2xl text-lg leading-relaxed text-text-muted">{suite.lead}</p>
      <div className="mt-8 flex flex-wrap gap-3"><a className={primaryLink} href={appLink(config, '/get-started?product=hr')}>Start with HR <ArrowRight className="h-4 w-4" aria-hidden /></a><a className={quietLink} href={siteLink(config, '/hr')}>See what HR does</a></div>
    </section>
    <section className="bg-muted" aria-labelledby="products-title">
      <div className="mx-auto max-w-6xl px-4 py-16">
        <h2 id="products-title" className="font-montserrat text-2xl font-bold text-text-main">Products</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{products.map((product) => <ProductCard key={product.key} product={product} config={config} />)}</div>
      </div>
    </section>
    <section className="mx-auto grid max-w-6xl gap-8 px-4 py-16 md:grid-cols-3" aria-label="Why STECHAD">
      {suite.points.map((point) => <div key={point.title}><h3 className="font-montserrat text-lg font-bold text-text-main">{point.title}</h3><p className="mt-2 text-sm leading-relaxed text-text-muted">{point.body}</p></div>)}
    </section>
  </>;
}

function HRPage({ config }: { config: HostConfig }) {
  return <>
    <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 md:py-20 lg:grid-cols-[1fr_1.1fr]" aria-labelledby="hr-title">
      <div>
        <p className={eyebrow}>{hr.eyebrow}</p>
        <h1 id="hr-title" className="mt-4 font-montserrat text-4xl font-extrabold leading-tight text-text-main md:text-5xl">{hr.title}</h1>
        <p className="mt-6 text-lg leading-relaxed text-text-muted">{hr.lead}</p>
        <div className="mt-8 flex flex-wrap gap-3"><a className={primaryLink} href={appLink(config, '/get-started?product=hr')}>Start free <ArrowRight className="h-4 w-4" aria-hidden /></a><a className={quietLink} href={appLink(config, '/login?product=hr')}>Sign in</a></div>
        <p className="mt-4 text-sm text-text-muted">{hr.pricingNote}</p>
      </div>
      <img src="/marketing/hr-workspace.png" alt={hr.imageAlt} width={1440} height={1024} className="w-full rounded-lg border border-border shadow-smooth" />
    </section>
    <section className="bg-muted" aria-labelledby="features-title">
      <div className="mx-auto max-w-6xl px-4 py-16">
        <h2 id="features-title" className="font-montserrat text-2xl font-bold text-text-main">Everything your HR team does, in one place</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{hr.features.map((feature) => <article key={feature.title} className="rounded-lg border border-border bg-background p-6"><h3 className="font-semibold text-text-main">{feature.title}</h3><p className="mt-2 text-sm leading-relaxed text-text-muted">{feature.body}</p></article>)}</div>
      </div>
    </section>
    <section className="mx-auto grid max-w-6xl gap-12 px-4 py-16 md:grid-cols-2" aria-labelledby="start-title">
      <div>
        <h2 id="start-title" className="font-montserrat text-2xl font-bold text-text-main">Get started in three steps</h2>
        <ol className="mt-6 space-y-5">{hr.steps.map((step, index) => <li key={step.title} className="flex gap-4"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-white">{index + 1}</span><div><p className="font-semibold text-text-main">{step.title}</p><p className="text-sm text-text-muted">{step.body}</p></div></li>)}</ol>
      </div>
      <div>
        <h2 className="font-montserrat text-2xl font-bold text-text-main">You stay in control</h2>
        <ul className="mt-6 space-y-3">{hr.trust.map((item) => <li key={item} className="flex gap-3 text-sm text-text-muted"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />{item}</li>)}</ul>
        <a className={`${primaryLink} mt-8`} href={appLink(config, '/get-started?product=hr')}>Create your free account</a>
      </div>
    </section>
  </>;
}

function CareersPage({ config }: { config: HostConfig }) {
  const pointIcons = [BadgeCheck, Globe2, Lock];
  return <section className="mx-auto grid max-w-6xl items-start gap-12 px-4 py-16 md:grid-cols-2 md:py-20" aria-labelledby="careers-title">
    <div>
      <p className={eyebrow}>{careers.eyebrow}</p>
      <h1 id="careers-title" className="mt-4 font-montserrat text-4xl font-extrabold leading-tight text-text-main">{careers.title}</h1>
      <p className="mt-6 text-lg leading-relaxed text-text-muted">{careers.lead}</p>
      <ul className="mt-6 space-y-3">{careers.points.map((point, index) => { const Icon = pointIcons[index % pointIcons.length]; return <li key={point} className="flex gap-3 text-sm text-text-muted"><Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />{point}</li>; })}</ul>
      <a className={`${primaryLink} mt-8`} href={appLink(config, '/talent-signup')}>Join as talent</a>
    </div>
    <div className="rounded-lg border border-border bg-background p-6">
      <h2 className="font-semibold text-text-main">Ways to work with us</h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">{careers.roles.map((role) => <li key={role} className="rounded-md border border-border bg-muted p-4 text-sm font-medium text-text-main">{role}</li>)}</ul>
      <p className="mt-6 text-sm text-text-muted">Already joined? <a className="font-semibold text-primary underline" href={appLink(config, '/login')}>Sign in</a> to see open jobs.</p>
    </div>
  </section>;
}

function ComingSoonPage({ product, config }: { product: Product; config: HostConfig }) {
  return <section className="mx-auto max-w-3xl px-4 py-24 text-center" aria-labelledby="soon-title">
    <p className={eyebrow}>{brand.suite} {product.name}</p>
    <h1 id="soon-title" className="mt-4 font-montserrat text-4xl font-extrabold text-text-main">{product.name} is coming soon</h1>
    <p className="mt-4 text-lg text-text-muted">{product.summary} It will use the same account and organization as HR.</p>
    <a className={`${primaryLink} mt-8`} href={siteLink(config, '/hr')}>Start with HR today</a>
  </section>;
}

const titles: Record<PageKey, string> = { suite: `${brand.suite} | Business software for growing teams`, hr: `${brand.hr} | People, attendance, leave and recruitment`, careers: `Careers | ${brand.suite}`, crm: `CRM | ${brand.suite}`, finance: `Finance | ${brand.suite}`, projects: `Projects | ${brand.suite}`, missing: `Page not found | ${brand.suite}` };

export default function MarketingApp({ pathname = window.location.pathname, config = hostConfig() }: { pathname?: string; config?: HostConfig }) {
  const page = pageFor(pathname);
  document.title = titles[page];
  const product = products.find((entry) => entry.key === page);
  let content: ReactNode;
  if (page === 'suite') content = <SuitePage config={config} />;
  else if (page === 'hr') content = <HRPage config={config} />;
  else if (page === 'careers') content = <CareersPage config={config} />;
  else if (product) content = <ComingSoonPage product={product} config={config} />;
  else content = <section className="mx-auto max-w-3xl px-4 py-24 text-center"><h1 className="font-montserrat text-3xl font-extrabold text-text-main">Page not found</h1><a className={`${primaryLink} mt-8`} href={siteLink(config, '/')}>Go to the home page</a></section>;
  return <div className="flex min-h-screen flex-col bg-background font-inter text-text-main">
    <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-10 focus:rounded-md focus:bg-background focus:px-4 focus:py-2">Skip to content</a>
    <Header config={config} />
    <main id="main" className="flex-1">{content}</main>
    <Footer config={config} />
  </div>;
}
