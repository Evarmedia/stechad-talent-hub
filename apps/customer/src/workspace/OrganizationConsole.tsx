import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Navigate, NavLink, useLocation } from 'react-router-dom';
import { BriefcaseBusiness, CreditCard, Settings, UsersRound, type LucideIcon } from 'lucide-react';
import { Button } from '@stechad/ui/button';
import api from '@stechad/platform-client/apiService';
import { getErrorMessage } from '@stechad/platform-client/errors';
import { useAuthContext } from '../hooks/useAuthContext';
import OrganizationBilling from '../billing/OrganizationBilling';
import AccountSettings from '../pages/AccountSettings';
import ProductPage from '../products/ProductPage';
import OrganizationSettings from './OrganizationSettings';
import { productPath } from './navigation';
import { ConsoleContext, productIcons, type Catalog, type ConsoleState } from './console';

// The organization console: one sidebar (products, then organization pages) and one page at a time.
// It replaces the old Workspace and Products tabs, which listed the same products twice.

function useCatalog(): ConsoleState {
  const { activeOrganizationId } = useAuthContext();
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [loading, setLoading] = useState(true), [error, setError] = useState(''), [pendingJoins, setPendingJoins] = useState(0);
  const [version, setVersion] = useState(0);
  const sequence = useRef(0);
  useEffect(() => {
    const request = ++sequence.current;
    const base = `organizations/${encodeURIComponent(activeOrganizationId)}`;
    setLoading(true); setError('');
    void api.get(`${base}/products`).then(async response => {
      if (request !== sequence.current) return;
      setCatalog(response.data);
      // Pending join requests are shown as a count next to Members; managers only.
      if (response.data.can_manage) {
        const joins = await api.get(`${base}/join-requests`).catch(() => null);
        if (request === sequence.current) setPendingJoins((joins?.data?.requests || []).filter((row: { status?: string }) => !row.status || row.status === 'pending').length);
      }
    }).catch(cause => { if (request === sequence.current) setError(getErrorMessage(cause)); })
      .finally(() => { if (request === sequence.current) setLoading(false); });
    return () => { sequence.current = request + 1; };
  }, [activeOrganizationId, version]);
  const reload = useCallback(() => setVersion(value => value + 1), []);
  return { catalog, loading, error, reload, pendingJoins };
}

function SidebarLink({ to, icon: Icon, label, note, end }: { to: string; icon: LucideIcon; label: string; note?: ReactNode; end?: boolean }) {
  return <NavLink to={to} end={end} className={({ isActive }) => `console-link${isActive ? ' active' : ''}`}><Icon aria-hidden="true" /><span>{label}</span>{note}</NavLink>;
}

function Sidebar({ state }: { state: ConsoleState }) {
  const { organizations, activeOrganizationId } = useAuthContext();
  const role = organizations?.find(row => row.organization_id === activeOrganizationId)?.membership_role;
  const manager = state.catalog ? state.catalog.can_manage : ['owner', 'admin'].includes(role);
  const { pathname } = useLocation();
  const nav = useRef<HTMLElement>(null);
  // On phones the sidebar is a horizontal strip; keep the current page's link visible.
  useEffect(() => { nav.current?.querySelector('.console-link.active')?.scrollIntoView?.({ block: 'nearest', inline: 'center' }); }, [pathname, state.catalog]);
  return <nav ref={nav} className="console-sidebar" aria-label="Organization console">
    <p className="console-heading">Products</p>
    <div className="console-group">
      {state.catalog?.products.map(product => <SidebarLink key={product.product_key} to={`/organization/products/${product.product_key}`} icon={productIcons[product.product_key] || BriefcaseBusiness} label={product.name}
        note={product.status === 'coming_soon' ? <small>Soon</small> : product.status !== 'available' ? <small>Unavailable</small> : undefined} />)}
      {!state.catalog && state.loading && <p className="console-note" role="status">Loading products…</p>}
    </div>
    <p className="console-heading">Organization</p>
    <div className="console-group">
      {manager && <SidebarLink to="/organization/members" icon={UsersRound} label="Members" note={state.pendingJoins ? <small className="console-count" aria-label={`${state.pendingJoins} waiting to join`}>{state.pendingJoins}</small> : undefined} />}
      {manager && <SidebarLink to="/organization/billing" icon={CreditCard} label="Billing" />}
      <SidebarLink to="/organization/settings" icon={Settings} label="Settings" />
    </div>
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
