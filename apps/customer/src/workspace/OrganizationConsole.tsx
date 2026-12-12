import { useEffect, useRef, type ReactNode } from 'react';
import { Navigate, NavLink, useLocation } from 'react-router-dom';
import { Button } from '@stechad/ui/button';
import OrganizationBilling from '../billing/OrganizationBilling';
import AccountSettings from '../pages/AccountSettings';
import ProductPage from '../products/ProductPage';
import OrganizationSettings from './OrganizationSettings';
import { productPath } from './navigation';
import { useAuthContext } from '../hooks/useAuthContext';
import { ConsoleContext, consoleLinks, useCatalog, type ConsoleLink, type ConsoleState } from './console';

// The organization console: one sidebar (products, then organization pages) and one page at a time.
// It replaces the old Workspace and Products tabs, which listed the same products twice.


function SidebarLink({ link }: { link: ConsoleLink }) {
  const Icon = link.icon;
  return <NavLink to={link.to} className={({ isActive }) => `console-link${isActive ? ' active' : ''}`}><Icon aria-hidden="true" /><span>{link.label}</span>
    {link.note && <small>{link.note}</small>}
    {link.count ? <small className="console-count" aria-label={`${link.count} waiting to join`}>{link.count}</small> : null}
  </NavLink>;
}

function Sidebar({ state }: { state: ConsoleState }) {
  const { organizations, activeOrganizationId } = useAuthContext();
  const role = organizations?.find(row => row.organization_id === activeOrganizationId)?.membership_role;
  const links = consoleLinks(state, ['owner', 'admin'].includes(role));
  const { pathname } = useLocation();
  const nav = useRef<HTMLElement>(null);
  // On phones the sidebar is a horizontal strip; keep the current page's link visible.
  useEffect(() => { nav.current?.querySelector('.console-link.active')?.scrollIntoView?.({ block: 'nearest', inline: 'center' }); }, [pathname, state.catalog]);
  return <nav ref={nav} className="console-sidebar" aria-label="Organization console">
    <p className="console-heading">Products</p>
    <div className="console-group">
      {links.products.map(link => <SidebarLink key={link.to} link={link} />)}
      {!state.catalog && state.loading && <p className="console-note" role="status">Loading products…</p>}
    </div>
    <p className="console-heading">Organization</p>
    <div className="console-group">{links.organization.map(link => <SidebarLink key={link.to} link={link} />)}</div>
  </nav>;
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
    : <main id="workspace-main" tabIndex={-1} className="console-main"><AccountSettings /></main>;
  return <ConsoleContext.Provider value={state}><div className="console"><Sidebar state={state} /><div className="console-page">{page}</div></div></ConsoleContext.Provider>;
}
