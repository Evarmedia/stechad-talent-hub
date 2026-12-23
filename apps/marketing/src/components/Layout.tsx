import STECHADLogo from '@stechad/ui/STECHADLogo';
import { Mail, MapPin, Menu, Phone, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { brand, offices, products } from '../content/site';
import { appLink, type HostConfig } from '../hosts';
import { SmartLink } from './ui';
import { primaryButton, quietButton, wrap } from './styles';

type NavItem = { to: string; label: string; end?: boolean };
const suiteNav: NavItem[] = [{ to: '/products', label: 'Products' }, { to: '/pricing', label: 'Pricing' }, { to: '/security', label: 'Security' }, { to: '/about', label: 'About' }, { to: '/contact', label: 'Contact' }];
const hrNav: NavItem[] = [{ to: '/hr', label: 'Overview', end: true }, { to: '/hr/features', label: 'Features' }, { to: '/hr/ai', label: 'AI' }, { to: '/hr/pricing', label: 'Pricing' }, { to: '/hr/demo', label: 'Request a demo' }];
const navClass = ({ isActive }: { isActive: boolean }) => `m-underline rounded-md px-3 py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${isActive ? 'text-primary' : 'text-text-main hover:text-primary'}`;

function MobileMenu({ items, config, startHref }: { items: NavItem[]; config: HostConfig; startHref: string }) {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', close); document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', close); document.body.style.overflow = ''; };
  }, [open]);
  return <div className="lg:hidden">
    <button type="button" className="m-press inline-flex h-11 w-11 items-center justify-center rounded-md border border-border text-text-main" aria-expanded={open} aria-controls="mobile-menu" aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen((value) => !value)}>{open ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}</button>
    {open && <div id="mobile-menu" className="fixed inset-x-0 bottom-0 top-[var(--header-h,4.5rem)] z-40 overflow-y-auto bg-background px-4 pb-10 pt-4">
      <nav aria-label="Menu" className="flex flex-col">
        {items.map((item) => <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `border-b border-border py-4 text-lg font-semibold ${isActive ? 'text-primary' : 'text-text-main'}`}>{item.label}</NavLink>)}
      </nav>
      <div className="mt-8 grid gap-3"><a className={quietButton} href={appLink(config, '/login')}>Sign in</a><a className={primaryButton} href={startHref}>Start free</a></div>
    </div>}
  </div>;
}

function Logo({ to, label, sub }: { to: string; label: string; sub?: string }) {
  return <SmartLink to={to} className="flex shrink-0 items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={`${label} home`}>
    <STECHADLogo size={34} className="h-auto" />
    <span className="font-montserrat text-xl font-extrabold leading-none text-primary">{label}{sub && <span className="ml-1.5 font-bold text-text-main">{sub}</span>}</span>
  </SmartLink>;
}

export function SuiteHeader({ config }: { config: HostConfig }) {
  const start = appLink(config, '/get-started?product=hr');
  return <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
    <div className={`${wrap} flex h-[4.5rem] items-center justify-between gap-4`}>
      <Logo to="/" label={brand.suite} />
      <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">{suiteNav.map((item) => <NavLink key={item.to} to={item.to} className={navClass}>{item.label}</NavLink>)}</nav>
      <div className="hidden items-center gap-2 lg:flex"><a className="m-underline px-3 py-2 text-sm font-medium text-text-main hover:text-primary" href={appLink(config, '/login')}>Sign in</a><a className={primaryButton} href={start}>Start free</a></div>
      <MobileMenu items={[{ to: '/hr', label: 'STECHAD HR' }, ...suiteNav]} config={config} startHref={start} />
    </div>
  </header>;
}

// The HR site: a thin suite strip above the product's own header, like each product site in a suite.
export function HRHeader({ config }: { config: HostConfig }) {
  const start = appLink(config, '/get-started?product=hr');
  return <header className="sticky top-0 z-30 bg-background/95 backdrop-blur">
    <div className="border-b border-border bg-muted">
      <div className={`${wrap} flex h-9 items-center justify-between text-xs`}>
        <SmartLink to="/" className="m-underline font-semibold text-text-main">{brand.suite}</SmartLink>
        <nav aria-label="STECHAD products" className="flex items-center gap-4 text-text-muted">{products.map((product) => <SmartLink key={product.key} to={`/${product.key}`} className={`m-underline ${product.key === 'hr' ? 'font-semibold text-primary' : 'hover:text-text-main'}`}>{product.name}</SmartLink>)}</nav>
      </div>
    </div>
    <div className="border-b border-border">
      <div className={`${wrap} flex h-[4.5rem] items-center justify-between gap-4`}>
        <Logo to="/hr" label={brand.suite} sub="HR" />
        <nav aria-label="STECHAD HR" className="hidden items-center gap-1 lg:flex">{hrNav.map((item) => <NavLink key={item.to} to={item.to} end={item.end} className={navClass}>{item.label}</NavLink>)}</nav>
        <div className="hidden items-center gap-2 lg:flex"><a className="m-underline px-3 py-2 text-sm font-medium text-text-main hover:text-primary" href={appLink(config, '/login?product=hr')}>Sign in</a><a className={primaryButton} href={start}>Start free</a></div>
        <MobileMenu items={hrNav} config={config} startHref={start} />
      </div>
    </div>
  </header>;
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return <div><p className="font-semibold text-text-main">{title}</p><ul className="mt-3 space-y-2">{children}</ul></div>;
}
const footerLink = 'm-underline hover:text-primary';

export function Footer() {
  return <footer className="border-t border-border bg-muted text-sm text-text-muted">
    <div className={`${wrap} grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]`}>
      <div className="space-y-3">
        <p className="font-montserrat text-lg font-extrabold text-text-main">{brand.suite}</p><p className="max-w-xs">{brand.tagline}</p>
        <p className="flex items-center gap-2"><Mail className="h-4 w-4 text-primary" aria-hidden /><a className={footerLink} href={`mailto:${brand.email}`}>{brand.email}</a></p>
      </div>
      <FooterColumn title="Products">{products.map((product) => <li key={product.key}><SmartLink className={footerLink} to={`/${product.key}`}>{product.key === 'hr' ? brand.hr : `${product.name} (coming soon)`}</SmartLink></li>)}</FooterColumn>
      <FooterColumn title="STECHAD HR"><li><SmartLink className={footerLink} to="/hr/features">Features</SmartLink></li><li><SmartLink className={footerLink} to="/hr/ai">AI</SmartLink></li><li><SmartLink className={footerLink} to="/hr/pricing">Pricing</SmartLink></li><li><SmartLink className={footerLink} to="/hr/demo">Request a demo</SmartLink></li></FooterColumn>
      <FooterColumn title="Company"><li><SmartLink className={footerLink} to="/about">About</SmartLink></li><li><SmartLink className={footerLink} to="/security">Security</SmartLink></li><li><SmartLink className={footerLink} to="/careers">Careers</SmartLink></li><li><SmartLink className={footerLink} to="/contact">Contact</SmartLink></li></FooterColumn>
    </div>
    <div className={`${wrap} grid gap-6 border-t border-border py-8 md:grid-cols-2`}>
      {offices.map((office) => <address key={office.name} className="space-y-1.5 not-italic"><p className="font-semibold text-text-main">{office.name}</p>
        <p className="flex items-center gap-2"><Phone className="h-4 w-4 text-primary" aria-hidden />{office.phone}</p>
        <p className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />{office.address}</p></address>)}
    </div>
    <div className={`${wrap} flex flex-wrap items-center justify-between gap-x-6 gap-y-2 pb-8 text-xs`}><p>© {new Date().getFullYear()} {brand.suite}. All rights reserved.</p><ul className="flex gap-1"><li><SmartLink className={`${footerLink} inline-flex min-h-11 items-center px-2`} to="/terms">Terms and Conditions</SmartLink></li><li><SmartLink className={`${footerLink} inline-flex min-h-11 items-center px-2`} to="/privacy">Privacy Policy</SmartLink></li></ul></div>
  </footer>;
}

export function SiteLayout({ site, config }: { site: 'suite' | 'hr'; config: HostConfig }) {
  return <div className="flex min-h-screen flex-col bg-background font-inter text-text-main" style={{ ['--header-h' as string]: site === 'hr' ? '6.75rem' : '4.5rem' }}>
    <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:shadow">Skip to content</a>
    {site === 'hr' ? <HRHeader config={config} /> : <SuiteHeader config={config} />}
    <main id="main" className="flex-1"><Outlet /></main>
    <Footer />
  </div>;
}
