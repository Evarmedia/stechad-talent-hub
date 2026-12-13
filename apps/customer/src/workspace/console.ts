import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { BookUser, BriefcaseBusiness, Coins, CreditCard, Globe, Handshake, Settings, UsersRound, type LucideIcon } from 'lucide-react';
import api from '@stechad/platform-client/apiService';
import { getErrorMessage } from '@stechad/platform-client/errors';
import type { Product } from '@stechad/platform-client/contracts/products';
import { useAuthContext } from '../hooks/useAuthContext';

// Shared by the organization console and the product pages it renders.
export const productIcons: Record<string, LucideIcon> = { hr: UsersRound, crm: Handshake, finance: Coins, projects: BriefcaseBusiness };
export type Catalog = { products: Product[]; can_manage: boolean };
export type ConsoleState = { catalog: Catalog | null; loading: boolean; error: string; reload: () => void; pendingJoins: number; talentPage: boolean;
  // Talent pool sign-ups waiting for a decision; the sign-ups screen updates it after each decision.
  pendingSignups: number; setPendingSignups: (count: number) => void };
export const ConsoleContext = createContext<ConsoleState | null>(null);
// Null outside the console or HR shell (for example in isolated component tests).
export const useOptionalConsole = () => useContext(ConsoleContext);
export const useConsole = () => { const value = useContext(ConsoleContext); if (!value) throw new Error('useConsole must be used inside OrganizationConsole'); return value; };

// Loads the selected organization's product catalog, and for managers the pending join-request count.
export function useCatalog(): ConsoleState {
  const { activeOrganizationId, organizations, features, user } = useAuthContext();
  const role = organizations?.find((row: { organization_id: string }) => row.organization_id === activeOrganizationId)?.membership_role;
  const talentPage = canEditTalentPage(features, role, user?.effective_permissions);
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
  const [pendingSignups, setPendingSignups] = useState(0);
  useEffect(() => {
    setPendingSignups(0);
    if (!talentPage || !activeOrganizationId) return;
    let current = true;
    void api.get(`organizations/${encodeURIComponent(activeOrganizationId)}/talent-page/sign-ups/summary`).then(response => { if (current) setPendingSignups(response.data?.counts?.pending || 0); }).catch(() => undefined);
    return () => { current = false; };
  }, [activeOrganizationId, talentPage, version]);
  const reload = useCallback(() => setVersion(value => value + 1), []);
  return { catalog, loading, error, reload, pendingJoins, talentPage, pendingSignups, setPendingSignups };
}

export type ConsoleLink = { to: string; label: string; fullLabel?: string; icon: LucideIcon; product?: string; note?: 'Soon' | 'Unavailable'; count?: number; countLabel?: string };
// One list for the console sidebar, the HR icon rail and HR's phone menu, so they never disagree.
// fullLabel is used outside the console sidebar, where a bare "Settings" would clash with HR's own.
// The public talent page is the HR plan feature hr.talent_page. Owners and admins edit it, and so do HR roles
// given "Manage the public talent page"; the server checks the same rule.
export function canEditTalentPage(features: string[] | undefined, membershipRole: string | undefined, permissions: string[] | undefined) {
  return Boolean(features?.includes('hr.talent_page') && (['owner', 'admin'].includes(membershipRole || '') || permissions?.includes('hr.talent_page.manage')));
}
export function consoleLinks(state: ConsoleState, fallbackManager = false): { products: ConsoleLink[]; organization: ConsoleLink[] } {
  const manager = state.catalog ? state.catalog.can_manage : fallbackManager;
  return {
    products: (state.catalog?.products || []).map(product => ({ to: `/organization/products/${product.product_key}`, label: product.name, icon: productIcons[product.product_key] || BriefcaseBusiness, product: product.product_key, note: product.status === 'coming_soon' ? 'Soon' as const : product.status !== 'available' ? 'Unavailable' as const : undefined })),
    organization: [
      ...(manager ? [{ to: '/organization/members', label: 'Members', icon: BookUser, count: state.pendingJoins, countLabel: 'waiting to join' }, { to: '/organization/billing', label: 'Billing', icon: CreditCard }] : []),
      // Only when the plan includes it and this person may edit it (see canEditTalentPage).
      ...(state.talentPage ? [{ to: '/organization/talent-page', label: 'Talent page', icon: Globe, count: state.pendingSignups, countLabel: 'waiting for approval' }] : []),
      { to: '/organization/settings', label: 'Settings', fullLabel: 'Organization settings', icon: Settings },
    ],
  };
}
