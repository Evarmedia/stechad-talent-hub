import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { Button } from '@stechad/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@stechad/ui/tooltip';
import { useIsMobile } from '@stechad/ui/hooks/use-mobile';
import OrganizationBilling from '../billing/OrganizationBilling';
import AccountSettings from '../pages/AccountSettings';
import ProductPage from '../products/ProductPage';
import OrganizationSettings from './OrganizationSettings';
import { productPath } from './navigation';
import { useAuthContext } from '../hooks/useAuthContext';
import { ConsoleContext, consoleLinks, useCatalog, type ConsoleLink, type ConsoleState } from './console';
import TalentSignups from '../talentPage/editor/TalentSignups';
import TalentShare from '../talentPage/editor/TalentShare';

// Loaded on its own: it brings the text editing library, which no other page needs.
const TalentPageEditor = lazy(() => import('../talentPage/editor/TalentPageEditor'));

// The organization console: one sidebar (products, then organization pages) and one page at a time.
// It replaces the old Workspace and Products tabs, which listed the same products twice.


// Folded, a link is an icon tile with a tooltip, like HR's rail; open, it shows its label, note and count.
// Link with a manual active check: the tooltip's Slot would break NavLink's className function.
function SidebarLink({ link, folded }: { link: ConsoleLink; folded: boolean }) {
  const Icon = link.icon;
  const { pathname } = useLocation();
  const here = pathname === link.to || pathname.startsWith(`${link.to}/`);
  const name = `${link.fullLabel || link.label}${link.note ? ` (${link.note === 'Soon' ? 'coming soon' : 'unavailable'})` : ''}${link.count ? `, ${link.count} ${link.countLabel}` : ''}`;
  const anchor = <Link to={link.to} aria-label={folded ? name : undefined} aria-current={here ? 'page' : undefined} className={`console-link${here ? ' active' : ''}${link.note ? ' muted' : ''}`}><Icon aria-hidden="true" /><span>{link.label}</span>
    {link.note && <small>{link.note}</small>}
    {link.count ? <small className="console-count" aria-label={`${link.count} ${link.countLabel}`}>{link.count}</small> : null}
  </Link>;
  return folded ? <Tooltip><TooltipTrigger asChild>{anchor}</TooltipTrigger><TooltipContent side="right">{name}</TooltipContent></Tooltip> : anchor;
}

// The choice to fold the sidebar is remembered in this browser; it starts open.
const foldedKey = 'stechad.console-sidebar-folded';
function useFolded() {
  const [folded, setFolded] = useState(() => { try { return localStorage.getItem(foldedKey) === 'true'; } catch { return false; } });
  useEffect(() => { try { localStorage.setItem(foldedKey, String(folded)); } catch { /* private mode: keep it for this visit */ } }, [folded]);
  return [folded, setFolded] as const;
}

// Same dark colours and icons as HR's console rail. Open: headings and labels. Folded: exactly the rail.
// On phones it becomes a horizontal strip with labels, whatever the folded choice.
function Sidebar({ state }: { state: ConsoleState }) {
  const { organizations, activeOrganizationId } = useAuthContext();
  const role = organizations?.find(row => row.organization_id === activeOrganizationId)?.membership_role;
  const links = consoleLinks(state, ['owner', 'admin'].includes(role));
  // On phones, coming-soon products go last, so they don't push Members, Billing and Settings off the screen.
  const phone = useIsMobile();
  const soon = phone ? links.products.filter(link => link.note === 'Soon') : [];
  const { pathname } = useLocation();
  const nav = useRef<HTMLElement>(null);
  const [folded, setFolded] = useFolded();
  const ToggleIcon = folded ? PanelLeftOpen : PanelLeftClose, toggleLabel = folded ? 'Expand sidebar' : 'Collapse sidebar';
  // On phones the sidebar is a horizontal strip; keep the current page's link visible.
  useEffect(() => { nav.current?.querySelector('.console-link.active')?.scrollIntoView?.({ block: 'nearest', inline: 'center' }); }, [pathname, state.catalog]);
  return <nav ref={nav} className={`console-sidebar${folded ? ' folded' : ''}`} aria-label="Organization console"><div className="console-sidebar-inner">
    <div className="console-sidebar-top"><Tooltip><TooltipTrigger asChild>
      <button type="button" className="console-toggle" aria-expanded={!folded} aria-label={toggleLabel} onClick={() => setFolded(!folded)}><ToggleIcon aria-hidden="true" /></button>
    </TooltipTrigger><TooltipContent side="right">{toggleLabel}</TooltipContent></Tooltip></div>
    <p className="console-heading">Products</p>
    <div className="console-group">
      {links.products.filter(link => !soon.includes(link)).map(link => <SidebarLink key={link.to} link={link} folded={folded} />)}
      {!state.catalog && state.loading && <p className="console-note" role="status">Loading products…</p>}
    </div>
    <span className="console-divider" aria-hidden="true" />
    <p className="console-heading">Organization</p>
    <div className="console-group">{links.organization.map(link => <SidebarLink key={link.to} link={link} folded={folded} />)}</div>
    {soon.length > 0 && <><span className="console-divider" aria-hidden="true" /><div className="console-group">{soon.map(link => <SidebarLink key={link.to} link={link} folded={folded} />)}</div></>}
  </div></nav>;
}

// /workspace and /organization/products open the first live product, so people land somewhere useful.
function Landing({ state }: { state: ConsoleState }) {
  if (state.error) return <main id="workspace-main" tabIndex={-1} className="console-main"><div role="alert"><p>{state.error}</p><Button variant="outline" onClick={state.reload}>Retry products</Button></div></main>;
  if (!state.catalog) return <main id="workspace-main" tabIndex={-1} className="console-main"><p role="status">Loading your workspace…</p></main>;
  const first = state.catalog.products.find(product => product.status === 'available') || state.catalog.products[0];
  if (first) return <Navigate to={`/organization/products/${first.product_key}`} replace />;
  return <main id="workspace-main" tabIndex={-1} className="console-main"><h1 className="console-title">Workspace</h1><p className="console-lead">No products are available yet. Contact your organization administrator.</p></main>;
}

export default function OrganizationConsole() {
  const { pathname } = useLocation();
  const state = useCatalog();
  const path = pathname.replace(/\/$/, '');
  const product = productPath.exec(path);
  const page = product ? <ProductPage productKey={product[1]} tab={(product[2] as 'access' | 'subscription' | undefined) || 'overview'} />
    : path === '/workspace' || path === '/organization/products' ? <Landing state={state} />
    : path === '/organization/members' ? <OrganizationSettings section="members" />
    : path === '/organization/settings' ? <OrganizationSettings section="settings" />
    : path === '/organization/billing' ? <OrganizationBilling embedded />
    : path === '/organization/talent-page' ? <Suspense fallback={<main id="workspace-main" tabIndex={-1} className="console-main"><p role="status">Loading your talent page…</p></main>}><TalentPageEditor /></Suspense>
    : path === '/organization/talent-page/sign-ups' ? <TalentSignups />
    : path === '/organization/talent-page/share' ? <TalentShare />
    : <main id="workspace-main" tabIndex={-1} className="console-main"><AccountSettings /></main>;
  return <ConsoleContext.Provider value={state}><div className="console"><Sidebar state={state} /><div className="console-page">{page}</div></div></ConsoleContext.Provider>;
}
