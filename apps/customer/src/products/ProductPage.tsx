import { trialLeft } from '@stechad/platform-client/contracts/billing';
import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ArrowRight, BriefcaseBusiness, Sparkles } from 'lucide-react';
import { Button } from '@stechad/ui/button';
import ReasonDialog from '@stechad/ui/ReasonDialog';
import api from '@stechad/platform-client/apiService';
import type { Product } from '@stechad/platform-client/contracts/products';
import { useAuthContext } from '../hooks/useAuthContext';
import { productIcons, useConsole } from '../workspace/console';
import { productDestination } from '../workspace/navigation';
import ProductAccess from './ProductAccess';

type Tab = 'overview' | 'access' | 'subscription';
const commercialBlock = (product: Product) => ['SUBSCRIPTION_REQUIRED', 'SUBSCRIPTION_UNAVAILABLE'].includes(product.access_reason || '');
const productStatus = (product: Product) => product.status === 'coming_soon' ? 'Coming soon'
  : product.status !== 'available' ? 'Unavailable'
  : product.activation?.status === 'suspended' ? 'Suspended by platform administration'
  : !product.activation ? 'Not set up'
  : product.can_access ? 'Active'
  : commercialBlock(product) ? 'Subscription unavailable'
  : 'No access yet';
const seats = (product: Product) => { const s = product.subscription; return s ? s.seat_quantity === null ? `${s.seats_used} assigned, unlimited` : `${s.seats_used} of ${s.seat_quantity} seats assigned` : '—'; };

function Stat({ label, value, detail, urgent = false }: { label: string; value: string; detail?: string; urgent?: boolean }) {
  return <div className={`flex items-baseline justify-between gap-4 rounded-lg border p-4 sm:block sm:p-5 ${urgent ? 'border-amber-300 bg-amber-50' : 'bg-background'}`}><p className="shrink-0 text-sm text-muted-foreground">{label}</p><div className="min-w-0 text-right sm:mt-2 sm:text-left"><p className="font-semibold sm:text-xl">{value}</p>{detail && <p className={`mt-1 text-sm ${urgent ? 'font-medium text-amber-900' : 'text-muted-foreground'}`}>{detail}</p>}</div></div>;
}
// Managers see the trial countdown on the product card.
const trialOf = (product: { subscription?: { status: string; trial_end?: string | null } | null }) => product.subscription?.status === 'trialing' && product.subscription.trial_end ? trialLeft(product.subscription.trial_end) : null;
function Guidance({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border border-primary/20 bg-primary/5 p-4 text-sm">{children}</div>;
}

export default function ProductPage({ productKey, tab }: { productKey: string; tab: Tab }) {
  const { activeOrganizationId, selectOrganization } = useAuthContext();
  const navigate = useNavigate();
  const { catalog, loading, error, reload } = useConsole();
  const [activating, setActivating] = useState(false);
  const product = catalog?.products.find(row => row.product_key === productKey);
  const manager = Boolean(catalog?.can_manage);
  const base = `organizations/${encodeURIComponent(activeOrganizationId)}/products`;
  useEffect(() => { if (product) document.title = `${product.name} | STECHAD`; }, [product]);
  if (error) return <main id="workspace-main" tabIndex={-1} className="console-main"><div role="alert"><p className="text-destructive">{error}</p><Button variant="outline" onClick={reload}>Retry products</Button></div></main>;
  if (!catalog) return <main id="workspace-main" tabIndex={-1} className="console-main"><p role="status">{loading ? 'Loading product…' : ''}</p></main>;
  if (!product) return <main id="workspace-main" tabIndex={-1} className="console-main"><h1 className="console-title">Product not found</h1><p className="console-lead">This organization has no product called “{productKey}”. <Link className="text-primary underline" to="/workspace">Go to your workspace</Link></p></main>;
  // Members only see the overview; an unauthorized tab URL falls back to it.
  const current: Tab = manager ? tab : 'overview';
  const Icon = productIcons[product.product_key] || BriefcaseBusiness;
  // An existing activation stays usable even when the catalog marks the product unavailable.
  const destination = Boolean(product.can_access);
  const open = async () => {
    const response = await selectOrganization(activeOrganizationId);
    if (response?.data.user.role) navigate(productDestination(product.product_key, response.data.user) || '/workspace');
  };
  const pagePath = `/organization/products/${product.product_key}`;

  if (product.status === 'coming_soon') return <main id="workspace-main" tabIndex={-1} className="console-main">
    <Sparkles className="h-8 w-8 text-primary" aria-hidden="true" />
    <h1 className="console-title mt-4">{product.name}</h1>
    <p className="console-lead">{product.description ? `${product.description} ` : ''}Coming soon. Owners will be able to set it up here when it launches.</p>
  </main>;

  return <main id="workspace-main" tabIndex={-1} className="console-main">
    <header className="flex flex-wrap items-start justify-between gap-4 border-b pb-6">
      <div className="flex min-w-0 items-start gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary text-white" aria-hidden="true"><Icon className="h-6 w-6" /></span>
        <div className="min-w-0"><h1 className="console-title">{product.name}</h1>{product.description && <p className="text-muted-foreground">{product.description}</p>}
          <p className="mt-3 flex flex-wrap items-center gap-2 text-sm"><span className="rounded-full bg-primary/10 px-2.5 py-0.5 font-medium text-primary">{productStatus(product)}</span>{product.access_role && <span className="text-muted-foreground">You are {product.access_role}</span>}</p></div>
      </div>
      {destination ? <Button size="lg" onClick={() => void open()}>Open {product.name}<ArrowRight className="ml-1 h-4 w-4" aria-hidden="true" /></Button>
        : manager && product.status === 'available' && !product.activation && product.self_service ? <Button size="lg" onClick={() => setActivating(true)}>Set up {product.name}</Button> : null}
    </header>
    {manager && product.activation && <nav className="console-tabs" aria-label={`${product.name} sections`}>
      <NavLink to={pagePath} end>Overview</NavLink><NavLink to={`${pagePath}/access`}>Access</NavLink><NavLink to={`${pagePath}/subscription`}>Subscription</NavLink>
    </nav>}
    <div className="mt-6 space-y-6">
      {current === 'overview' || !product.activation ? <>
        {product.status !== 'available' ? product.can_access ? null : <Guidance>{product.name} is unavailable. Contact your organization administrator.</Guidance>
          : !product.activation ? <Guidance>{manager ? `${product.name} is not set up yet. Setting it up creates its roles; nobody, including you, gets access until assigned a role. HR is free for up to 5 people.` : `${product.name} is not set up for this organization yet. Ask an owner or administrator.`}</Guidance>
          : product.activation.status === 'suspended' ? <Guidance>{product.name} is suspended by platform administration. Existing records are kept.</Guidance>
          : commercialBlock(product) ? <Guidance>The {product.name} subscription is not active, so access is paused. {manager ? <Link className="font-semibold text-primary underline" to="/organization/billing">Manage subscription</Link> : 'Ask an owner or administrator to renew it.'}</Guidance>
          : !product.can_access ? <Guidance>{manager ? <>You have no {product.name} role yet. <Link className="font-semibold text-primary underline" to={`${pagePath}/access`}>Assign yourself a role</Link> to use {product.name}.</> : `Ask your organization administrator to manage ${product.name} access.`}</Guidance> : null}
        {product.activation && <div className="grid gap-2 sm:grid-cols-3 sm:gap-4">
          <Stat label="Your access" value={product.access_role || 'No role yet'} />
          {manager && <Stat label="Plan" value={product.subscription?.plan_name || '—'} detail={trialOf(product) ? `Trial · ${trialOf(product)!.label}` : undefined} urgent={trialOf(product)?.urgent} />}
          {manager && <Stat label="Seats" value={seats(product)} />}
        </div>}
      </> : current === 'access' ? <ProductAccess embedded base={`${base}/${product.product_key}`} onClose={() => navigate(pagePath)} />
        : <section className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-3 sm:gap-4">
            <Stat label="Plan" value={product.subscription?.plan_name || 'No subscription'} />
            <Stat label="Seats" value={seats(product)} />
            <Stat label="Status" value={trialOf(product) ? `Trial · ${trialOf(product)!.label}` : product.subscription ? product.subscription.can_access ? 'Active' : product.subscription.status.replace(/_/g, ' ') : '—'} urgent={trialOf(product)?.urgent} />
          </div>
          <p className="text-sm text-muted-foreground">Change plans, seats, renewal and payments on the billing page. <Link className="font-semibold text-primary underline" to="/organization/billing">Manage subscription</Link></p>
        </section>}
    </div>
    {activating && <ReasonDialog requireReason={false} title={`Set up ${product.name}`} description="Setting up creates organization roles. No member, including you, receives access until explicitly assigned a role." action="Confirm activation" onClose={() => setActivating(false)} onConfirm={async () => { await api.post(`${base}/${product.product_key}/activate`, {}); reload(); }} />}
  </main>;
}
