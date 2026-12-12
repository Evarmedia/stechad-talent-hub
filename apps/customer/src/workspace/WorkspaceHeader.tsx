import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, CreditCard, Grid2X2, Layers, Settings, UserRound } from 'lucide-react';
import { useAuthContext } from '../hooks/useAuthContext';
import OrganizationSwitcher from '../components/OrganizationSwitcher';
import STECHADLogo from '@stechad/ui/STECHADLogo';
import { Button } from '@stechad/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@stechad/ui/dropdown-menu';
import api from '@stechad/platform-client/apiService';
import { getErrorMessage } from '@stechad/platform-client/errors';
import type { Product } from '@stechad/platform-client/contracts/products';
import { isWorkspacePath, productDestination } from './navigation';
import './workspace.css';

export function ProductSwitcher() {
  const { user, activeOrganizationId, selectOrganization } = useAuthContext();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false), [error, setError] = useState('');
  const sequence = useRef(0);
  useEffect(() => () => { sequence.current++; }, []);
  const load = async (open: boolean) => {
    const request = ++sequence.current;
    if (!open) return;
    setLoading(true); setError(''); setProducts([]);
    try {
      const response = await api.get(`organizations/${encodeURIComponent(activeOrganizationId)}/products`);
      if (request === sequence.current) setProducts(response.data.products);
    } catch (cause) { if (request === sequence.current) setError(getErrorMessage(cause)); }
    finally { if (request === sequence.current) setLoading(false); }
  };
  const openProduct = async (product: Product) => {
    setError('');
    const response = await selectOrganization(activeOrganizationId);
    if (response?.data.user.role) navigate(productDestination(product.product_key, response.data.user) || '/workspace');
  };
  return <div className="workspace-product-picker"><span id="workspace-product-label">Product</span>
    <DropdownMenu onOpenChange={open => void load(open)}>
      <DropdownMenuTrigger asChild><Button variant="outline" className="workspace-product-trigger" aria-label="Switch product" disabled={!activeOrganizationId}><span>{isWorkspacePath(pathname) ? 'Workspace' : 'HR'}</span><ChevronDown aria-hidden="true" size={16} /></Button></DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72 max-w-[calc(100vw-2rem)]">
        <DropdownMenuItem onSelect={() => navigate('/workspace')}>Workspace</DropdownMenuItem>
        <DropdownMenuSeparator />
        {loading && <p role="status" className="p-3 text-sm">Loading products…</p>}
        {error && <p role="alert" className="p-3 text-sm text-destructive">{error}</p>}
        {products.map(product => <DropdownMenuItem key={product.product_key} disabled={product.status !== 'available' || !product.can_access || !productDestination(product.product_key, user)} onSelect={() => void openProduct(product)}>
          <span>{product.name}</span><span className="ml-auto text-xs text-text-muted">{product.status === 'coming_soon' ? 'Coming soon' : product.can_access && productDestination(product.product_key, user) ? 'Open' : 'Access unavailable'}</span>
        </DropdownMenuItem>)}
        <DropdownMenuSeparator /><DropdownMenuItem onSelect={() => navigate('/organization/products')}>Manage products</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  </div>;
}

export default function WorkspaceHeader({ hr = false }: { hr?: boolean }) {
  const { organizations, activeOrganizationId, user, logout } = useAuthContext();
  const membership = organizations?.find(row => row.organization_id === activeOrganizationId);
  const canManage = ['owner', 'admin'].includes(membership?.membership_role);
  return <div className="workspace-chrome">
    <a className="workspace-skip" href="#workspace-main">Skip to content</a>
    <header className="workspace-header">
      <Link to="/workspace" className="workspace-brand" aria-label="Stechad workspace"><STECHADLogo size={48} className="object-contain" /><span>STECHAD</span></Link>
      <div className="workspace-selectors"><OrganizationSwitcher /><ProductSwitcher /></div>
      <div className="workspace-account"><DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" aria-label="Account menu"><UserRound aria-hidden="true" /><span>{user?.first_name || 'Account'}</span><ChevronDown aria-hidden="true" size={14} /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem asChild><Link to="/settings">My settings</Link></DropdownMenuItem><DropdownMenuItem onSelect={() => void logout()}>Sign out</DropdownMenuItem></DropdownMenuContent></DropdownMenu><Button variant="outline" className="workspace-signout" onClick={() => void logout()}>Sign out</Button></div>
    </header>
    {/* Inside HR only: workspace pages use the organization console sidebar instead. */}
    {hr && <nav className="workspace-nav" aria-label="Organization navigation">
      <NavLink to="/workspace" end><Grid2X2 aria-hidden="true" />Workspace</NavLink>
      <NavLink to="/organization/products"><Layers aria-hidden="true" />Products</NavLink>
      <NavLink to="/organization/settings"><Settings aria-hidden="true" />Organization settings</NavLink>
      {canManage && <NavLink to="/organization/billing"><CreditCard aria-hidden="true" />Subscriptions</NavLink>}
      <span className="workspace-context">HR workspace</span>
    </nav>}
  </div>;
}
