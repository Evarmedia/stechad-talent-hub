import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { BookUser, BriefcaseBusiness, Coins, CreditCard, Handshake, Settings, UsersRound, type LucideIcon } from 'lucide-react';
import api from '@stechad/platform-client/apiService';
import { getErrorMessage } from '@stechad/platform-client/errors';
import type { Product } from '@stechad/platform-client/contracts/products';
import { useAuthContext } from '../hooks/useAuthContext';

// Shared by the organization console and the product pages it renders.
export const productIcons: Record<string, LucideIcon> = { hr: UsersRound, crm: Handshake, finance: Coins, projects: BriefcaseBusiness };
export type Catalog = { products: Product[]; can_manage: boolean };
export type ConsoleState = { catalog: Catalog | null; loading: boolean; error: string; reload: () => void; pendingJoins: number };
export const ConsoleContext = createContext<ConsoleState | null>(null);
// Null outside the console or HR shell (for example in isolated component tests).
export const useOptionalConsole = () => useContext(ConsoleContext);
export const useConsole = () => { const value = useContext(ConsoleContext); if (!value) throw new Error('useConsole must be used inside OrganizationConsole'); return value; };

// Loads the selected organization's product catalog, and for managers the pending join-request count.
export function useCatalog(): ConsoleState {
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

export type ConsoleLink = { to: string; label: string; fullLabel?: string; icon: LucideIcon; product?: string; note?: 'Soon' | 'Unavailable'; count?: number };
// One list for the console sidebar, the HR icon rail and HR's phone menu, so they never disagree.
// fullLabel is used outside the console sidebar, where a bare "Settings" would clash with HR's own.
export function consoleLinks(state: ConsoleState, fallbackManager = false): { products: ConsoleLink[]; organization: ConsoleLink[] } {
  const manager = state.catalog ? state.catalog.can_manage : fallbackManager;
  return {
    products: (state.catalog?.products || []).map(product => ({ to: `/organization/products/${product.product_key}`, label: product.name, icon: productIcons[product.product_key] || BriefcaseBusiness, product: product.product_key, note: product.status === 'coming_soon' ? 'Soon' as const : product.status !== 'available' ? 'Unavailable' as const : undefined })),
    organization: [
      ...(manager ? [{ to: '/organization/members', label: 'Members', icon: BookUser, count: state.pendingJoins }, { to: '/organization/billing', label: 'Billing', icon: CreditCard }] : []),
      { to: '/organization/settings', label: 'Settings', fullLabel: 'Organization settings', icon: Settings },
    ],
  };
}
