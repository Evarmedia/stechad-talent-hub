import { useState } from 'react';
import { Button } from '@stechad/ui/button';
import TypedConfirmDialog from '@stechad/ui/TypedConfirmDialog';
import api from '@stechad/platform-client/apiService';
import { useAuthContext } from '../hooks/useAuthContext';
import { useWalletRefusal } from './useWalletRefusal';

export type DangerOrganization = { organization_id: string; name: string; slug: string };

// Organization settings → Danger zone (owners only). Each row says what the action does; the
// confirmation repeats the target, scope and consequences and asks for a typed phrase.
export default function OrganizationDangerZone({ organization }: { organization: DangerOrganization }) {
  const { selectOrganization } = useAuthContext();
  const [deactivating, setDeactivating] = useState(false);
  const wallet = useWalletRefusal(() => setDeactivating(false));
  const phrase = `deactivate ${organization.slug}`;
  return <section className="workspace-section rounded-lg border border-destructive/40 p-4 md:p-6" aria-labelledby="danger-zone-title">
    <h2 id="danger-zone-title" className="text-destructive">Danger zone</h2>
    <ul className="mt-4 divide-y divide-destructive/20">
      <li className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0 last:pb-0">
        <div className="max-w-prose"><p className="font-semibold">Deactivate organization</p><p className="mt-1 text-sm text-text-muted">Members lose access until an owner reactivates it. Nothing is deleted. Renewal stops and saved cards are removed.</p></div>
        <Button type="button" variant="outline" className="border-destructive/60 text-destructive hover:bg-destructive/5" onClick={event => { wallet.open(event.currentTarget); setDeactivating(true); }}>Deactivate organization</Button>
      </li>
      <li className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0 last:pb-0">
        <div className="max-w-prose"><p className="font-semibold">Delete organization</p><p id="delete-organization-note" className="mt-1 text-sm text-text-muted">Removes it for everyone and erases its data after 30 days. Deactivate it first: deleting is available from the deactivated page.</p></div>
        <Button type="button" variant="outline" disabled aria-describedby="delete-organization-note" className="border-destructive/60 text-destructive">Delete organization</Button>
      </li>
    </ul>
    {deactivating && <TypedConfirmDialog
      title={`Deactivate ${organization.name}?`}
      description={`${organization.name} (${organization.slug}) will be closed to everyone except its owners until an owner reactivates it.`}
      consequences={[
        'Members lose access at once and are emailed. Nothing is deleted.',
        'The talent page goes offline, and pending invitations and the join code stop working.',
        'Auto-renewal is turned off and saved cards are removed. Time already paid for is not refunded.',
        'Owners can still reactivate it, export its data or delete it.',
      ]}
      phrase={phrase}
      action="Deactivate organization" busyAction="Deactivating…" returnFocus={wallet.returnFocus}
      onClose={() => setDeactivating(false)}
      onConfirm={async (typed) => {
        await wallet.watch(api.post(`organizations/${encodeURIComponent(organization.organization_id)}/deactivate`, { confirmation: typed }));
        // The session now lists it as deactivated, which shows the owners' deactivated page.
        await selectOrganization(organization.organization_id);
      }}>{wallet.way}</TypedConfirmDialog>}
  </section>;
}
