import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BriefcaseBusiness, Coins, Handshake, UsersRound } from 'lucide-react';
import { Button } from '@stechad/ui/button';
import { useAuthContext } from '../hooks/useAuthContext';
import api from '@stechad/platform-client/apiService';
import { getErrorMessage } from '@stechad/platform-client/errors';
import type { Product } from '@stechad/platform-client/contracts/products';
import { productDestination } from './navigation';
const icons = { hr: UsersRound, crm: Handshake, finance: Coins, projects: BriefcaseBusiness };
export default function WorkspaceHome() {
  const { user, organizations, activeOrganizationId, selectOrganization } = useAuthContext();
  const [data, setData] = useState<{ products: Product[]; can_manage: boolean } | null>(null);
  const [loading, setLoading] = useState(true), [error, setError] = useState(''), [reload, setReload] = useState(0);
  const sequence = useRef(0);
  const navigate = useNavigate();
  useEffect(() => {
    document.title = 'Workspace | STECHAD';
    const request = ++sequence.current;
    setLoading(true); setData(null); setError('');
    void api.get(`organizations/${encodeURIComponent(activeOrganizationId)}/products`).then(response => { if (request === sequence.current) setData(response.data); }).catch(cause => { if (request === sequence.current) setError(getErrorMessage(cause)); }).finally(() => { if (request === sequence.current) setLoading(false); });
    return () => { sequence.current = request + 1; };
  }, [activeOrganizationId, reload]);
  const organization = organizations?.find(row => row.organization_id === activeOrganizationId);
  const hr = data?.products.find(product => product.product_key === 'hr');
  const billing = hr?.subscription;
  const commercialBlock = ['SUBSCRIPTION_REQUIRED', 'SUBSCRIPTION_UNAVAILABLE'].includes(hr?.access_reason || '');
  const open = async () => {
    const response = await selectOrganization(activeOrganizationId);
    if (response?.data.user.role) navigate(productDestination('hr', response.data.user) || '/workspace');
  };
  return <main id="workspace-main" className="workspace-home" tabIndex={-1}>
    <div className="workspace-intro"><h1>Workspace</h1><p>Your tools for {organization?.name || 'this organization'}.</p></div>
    {loading && <p role="status">Loading your workspace…</p>}
    {error && <div role="alert"><p>{error}</p><Button variant="outline" onClick={() => setReload(value => value + 1)}>Retry workspace</Button></div>}
    {data && <>
      {hr ? <div className="workspace-launch-row"><section className="workspace-launch" aria-labelledby="workspace-hr-title"><UsersRound className="workspace-launch-icon" aria-hidden="true" /><div className="workspace-launch-content"><h2 id="workspace-hr-title">HR</h2><p>People, recruitment and everyday work.</p><div className="workspace-access"><span>{hr.status !== 'available' ? 'Unavailable' : hr.can_access ? 'Active' : commercialBlock ? 'Subscription unavailable' : hr.activation?.status === 'suspended' ? 'Suspended' : hr.activation ? 'Assignment needed' : 'Not activated'}</span>{hr.access_role && <span>{hr.access_role}</span>}</div>
        {hr.status === 'available' && hr.can_access ? <Button className="workspace-open" onClick={() => void open()}>Open HR</Button> : hr.status === 'available' && data.can_manage ? <Button className="workspace-open" asChild><Link to={commercialBlock ? '/organization/billing' : '/organization/products'}>{commercialBlock ? 'Manage subscription' : hr.activation ? 'Manage HR access' : 'Set up HR'}</Link></Button> : <p className="workspace-access-guidance">{hr.status === 'available' ? 'Ask your organization administrator to manage HR access.' : 'HR is unavailable. Contact your organization administrator.'}</p>}
      </div></section>
      <aside className="workspace-subscription" aria-label="Subscription summary">{data.can_manage ? <><h2>{billing?.plan_name || 'HR subscription'}</h2><p>{billing ? billing.seat_quantity === null ? `${billing.seats_used} active seats, unlimited capacity` : `${billing.seats_used} of ${billing.seat_quantity} seats assigned` : 'Activate HR to start with a free plan.'}</p>{billing && !billing.can_access && <p>Product access is {billing.status.replace(/_/g, ' ')}.</p>}<Link to="/organization/billing">Manage subscription</Link></> : <><h2>Your HR access</h2><p>{hr.can_access ? hr.access_role || user?.role_details?.name || 'Assigned to HR' : 'An administrator manages product access for your organization.'}</p><Link to="/organization/products">View products</Link></>}</aside></div> : <p>No products are available. Contact your organization administrator.</p>}
      <section className="workspace-future" aria-label="Other products">{data.products.filter(product => product.product_key !== 'hr').map(product => {
        const Icon = icons[product.product_key as keyof typeof icons] || BriefcaseBusiness;
        return <div key={product.product_key}><Icon aria-hidden="true" /><div><h2>{product.name}</h2><p>{product.status === 'coming_soon' ? 'Coming soon' : 'Not available yet'}</p></div></div>;
      })}</section>
    </>}
  </main>;
}
