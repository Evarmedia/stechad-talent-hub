import { useEffect, useState } from 'react';
import api from '@stechad/platform-client/apiService';
import { isAuthorizationChange } from './authorizationChange';

export type OrganizationOption = { organization_id: string; name: string; slug: string; status: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PARAM = 'organization';

// Searches organizations by name or slug (a pasted ID also works). Before typing it lists the newest ten.
export async function findOrganizations(text: string): Promise<OrganizationOption[]> {
  const value = text.trim();
  const response = await api.get('platform/organizations', { limit: 10, ...(UUID.test(value) ? { organization_id: value } : value ? { search: value } : {}) });
  return response.data.organizations;
}

// The chosen organization lives in ?organization=<id> so a refresh or a shared link reopens it. Not `enabled`: someone who may see
// the page but no organization on it.
export function useOrganizationParam(onAuthorizationChanged: () => void, enabled = true) {
  const [organization, setOrganization] = useState<OrganizationOption | null>(null);
  const [resolving, setResolving] = useState(() => enabled && UUID.test(new URLSearchParams(window.location.search).get(PARAM) || ''));
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get(PARAM) || '';
    if (!enabled || !UUID.test(id)) return;
    let live = true;
    void findOrganizations(id).then(rows => { if (live) setOrganization(rows[0] || null); })
      .catch(cause => { if (live && isAuthorizationChange(cause)) onAuthorizationChanged(); })
      .finally(() => { if (live) setResolving(false); });
    return () => { live = false; };
  }, [onAuthorizationChanged, enabled]);
  const choose = (next: OrganizationOption | null) => {
    const url = new URL(window.location.href);
    if (next) url.searchParams.set(PARAM, next.organization_id); else url.searchParams.delete(PARAM);
    window.history.replaceState({}, '', url);
    setOrganization(next);
  };
  return [organization, choose, resolving] as const;
}

