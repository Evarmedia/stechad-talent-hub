import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuthContext } from '../hooks/useAuthContext';
import { Button } from '@stechad/ui/button';
import { Input } from '@stechad/ui/input';
import ReasonDialog from '@stechad/ui/ReasonDialog';
import JoinAccess from './JoinAccess';
import SupportAccess from './SupportAccess';
import OrganizationAI from './OrganizationAI';
import HRPolicy from './HRPolicy';
import DataExport from '../components/DataExport';
import WalletDetails from '../hr/pages/dashboard/admin/payroll/WalletDetails';
import OrganizationDangerZone from '../dangerZone/OrganizationDangerZone';
import { notify } from '@stechad/ui/sonner';
import api from '@stechad/platform-client/apiService';
import { getErrorMessage } from '@stechad/platform-client/errors';
type Organization = { organization_id: string; name: string; slug: string; settings?: { hr_policy?: string } };
type Member = { membership_id: string; user_id: string; status: string; membership_role: string; user: { email: string; first_name?: string; last_name?: string } };
// A deleted account has no user; it must never blank the page.
const withUsers = (rows: Array<Omit<Member, 'user'> & { user: Member['user'] | null }> = []) => rows.filter((row): row is Member => Boolean(row.user));
type Change = { member: Member; updates: { status?: string; membership_role?: string }; label: string };
// One component, two console pages: Members (people, invitations, join code) and Settings (details, support access, leaving).
export default function OrganizationSettings({ section = 'settings' }: { section?: 'settings' | 'members' }) {
  const { activeOrganizationId, organizations, user, selectOrganization } = useAuthContext();
  const base = `organizations/${encodeURIComponent(activeOrganizationId)}`;
  const ownRole = organizations?.find(row => row.organization_id === activeOrganizationId)?.membership_role;
  const [organization, setOrganization] = useState<Organization | null>(null), [members, setMembers] = useState<Member[]>([]);
  const [canManage, setCanManage] = useState(false), [name, setName] = useState(''), [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [invite, setInvite] = useState({ email: '', first_name: '', membership_role: 'member' });
  const [change, setChange] = useState<Change | null>(null), [leaving, setLeaving] = useState(false);
  const sequence = useRef(0);
  const load = useCallback(async () => {
    const request = ++sequence.current; setLoading(true); setError(''); setOrganization(null); setMembers([]);
    try {
      const response = await api.get(base);
      if (request !== sequence.current) return;
      setOrganization(response.data.organization); setName(response.data.organization.name); setCanManage(response.data.can_manage);
      if (response.data.can_manage && section === 'members') {
        const listed = await api.get(`${base}/members`);
        if (request === sequence.current) setMembers(withUsers(listed.data.members));
      }
    } catch (cause) { if (request === sequence.current) setError(getErrorMessage(cause)); }
    finally { if (request === sequence.current) setLoading(false); }
  }, [base, section]);
  // An approved join request adds a member; refresh only the list, keeping the page in place.
  const reloadMembers = async () => {
    const request = sequence.current;
    try { const listed = await api.get(`${base}/members`); if (request === sequence.current) setMembers(withUsers(listed.data.members)); }
    catch (cause) { if (request === sequence.current) notify.error(getErrorMessage(cause)); }
  };
  useEffect(() => { document.title = section === 'members' ? 'Members | STECHAD' : 'Organization settings | STECHAD'; void load(); const request = sequence.current; return () => { sequence.current = request + 1; }; }, [load, section]);
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); if (busy) return;
    if (!name.trim() || name.trim().length > 200) { notify.error('Enter an organization name of up to 200 characters.'); document.getElementById('organization-name')?.focus(); return; }
    const request = sequence.current; setBusy(true);
    try {
      await api.request(base, { method: 'PATCH', data: { name: name.trim() } });
      if (request !== sequence.current) return;
      await selectOrganization(activeOrganizationId); notify.success('Organization updated.');
    } catch (cause) { if (request === sequence.current) notify.error(getErrorMessage(cause)); }
    finally { if (request === sequence.current) setBusy(false); }
  };
  const inviteMember = async (event: React.FormEvent) => {
    event.preventDefault(); if (busy) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(invite.email.trim())) { notify.error('Enter a valid email address.'); document.getElementById('member-email')?.focus(); return; }
    const request = sequence.current; setBusy(true);
    try {
      await api.post(`${base}/invitations`, { ...invite, email: invite.email.trim().toLowerCase(), hr_access_requested: false });
      if (request !== sequence.current) return;
      notify.success(`Invitation sent to ${invite.email.trim()}. Product access is assigned separately.`); setInvite({ email: '', first_name: '', membership_role: 'member' });
    } catch (cause) { if (request === sequence.current) notify.error(getErrorMessage(cause)); }
    finally { if (request === sequence.current) setBusy(false); }
  };
  const filtered = members.filter(member => `${member.user.email} ${member.user.first_name || ''} ${member.user.last_name || ''}`.toLowerCase().includes(search.toLowerCase()));
  return <main id="workspace-main" className="workspace-page" tabIndex={-1}>
    {section === 'members' ? <><h1>Members</h1><p>People in your organization. Membership does not grant product access; assign roles on each product's Access tab.</p></> : <><h1>Organization settings</h1><p>Your organization's details, AI features, HR policy, support access, data export and membership.</p></>}
    {loading && <p role="status" className="mt-6">{section === 'members' ? 'Loading members…' : 'Loading organization settings…'}</p>}
    {error && <div role="alert" className="mt-6 text-destructive"><p>{error}</p><Button variant="outline" onClick={() => void load()}>Retry settings</Button></div>}
    {organization && section === 'members' && !canManage && <p className="mt-6">Only an organization owner or administrator can manage members.</p>}
    {organization && section === 'settings' && <section className="workspace-section"><h2>Organization details</h2><p className="mb-4 text-sm text-text-muted">Organization code: {organization.slug}</p>
        {canManage ? <form className="workspace-form" noValidate onSubmit={event => void save(event)}><label htmlFor="organization-name">Organization name<Input id="organization-name" value={name} maxLength={200} disabled={busy} onChange={event => setName(event.target.value)} /></label><Button disabled={busy || name.trim() === organization.name}>Save organization</Button></form> : <p>{organization.name}. Only an organization owner or administrator can change these settings.</p>}
      </section>}
    {organization && section === 'members' && <>
      {canManage && <section className="workspace-section"><h2>Directory</h2><p className="text-sm text-text-muted">Paused or removed memberships keep their records.</p><label className="mt-4 block max-w-sm text-sm" htmlFor="member-search">Find a member<Input id="member-search" value={search} onChange={event => setSearch(event.target.value)} type="search" className="mt-2" /></label>
        <div className="workspace-members"><table><caption className="sr-only">Organization members</caption><thead><tr><th>Member</th><th>Organization role</th><th>Status</th><th>Actions</th></tr></thead><tbody>{filtered.map(member => <tr key={member.membership_id}><td>{[member.user.first_name, member.user.last_name].filter(Boolean).join(' ') || member.user.email}<small>{member.user.email}</small></td><td><select aria-label={`Role for ${member.user.email}`} value={member.membership_role} disabled={busy || ownRole !== 'owner'} onChange={event => setChange({ member, updates: { membership_role: event.target.value }, label: 'Change organization role' })}><option value="member">Member</option><option value="admin">Administrator</option><option value="owner">Owner</option></select></td><td>{member.status}</td><td><div className="workspace-member-actions"><Button size="sm" variant="outline" disabled={busy || (member.membership_role === 'owner' && ownRole !== 'owner')} onClick={() => setChange({ member, updates: { status: member.status === 'active' ? 'suspended' : 'active' }, label: member.status === 'active' ? 'Pause membership' : 'Restore membership' })}>{member.status === 'active' ? 'Pause' : 'Restore'}<span className="sr-only"> {member.user.email}</span></Button>{member.status !== 'removed' && <Button size="sm" variant="ghost" disabled={busy || (member.membership_role === 'owner' && ownRole !== 'owner')} onClick={() => setChange({ member, updates: { status: 'removed' }, label: 'Remove membership' })}>Remove<span className="sr-only"> {member.user.email}</span></Button>}</div></td></tr>)}</tbody></table></div>
        {!filtered.length && <p className="mt-4">{members.length ? 'No members match this search.' : 'No members to display.'}</p>}
      </section>}
      {canManage && <section className="workspace-section"><h2>Invite a member</h2><p className="mb-4 text-sm text-text-muted">The invitation grants organization membership. Assign product access from each product's Access tab after they join.</p><form className="workspace-form" noValidate onSubmit={event => void inviteMember(event)}><label htmlFor="member-email">Email address<Input id="member-email" type="email" value={invite.email} disabled={busy} onChange={event => setInvite({ ...invite, email: event.target.value })} /></label><label htmlFor="member-name">First name (optional)<Input id="member-name" value={invite.first_name} disabled={busy} onChange={event => setInvite({ ...invite, first_name: event.target.value })} maxLength={100} /></label><label htmlFor="member-role">Organization role<select id="member-role" className="h-10 px-3" value={invite.membership_role} disabled={busy} onChange={event => setInvite({ ...invite, membership_role: event.target.value })}><option value="member">Member</option>{ownRole === 'owner' && <><option value="admin">Administrator</option><option value="owner">Owner</option></>}</select></label><Button disabled={busy}>Send invitation</Button></form></section>}
      {canManage && <JoinAccess base={base} onMembersChanged={() => void reloadMembers()} />}
    </>}
    {organization && section === 'settings' && <>
      {/* Empty without an open wallet. First of the sections that load by themselves, so a link to it doesn't move while the others fill in. */}
      {ownRole === 'owner' && <div className="workspace-section empty:hidden"><WalletDetails organizationId={organization.organization_id} /></div>}
      <OrganizationAI base={base} />
      <HRPolicy key={organization.organization_id} base={base} canManage={canManage} policy={organization.settings?.hr_policy || ''} onSaved={hr_policy => setOrganization(current => current && { ...current, settings: { ...current.settings, hr_policy } })} />
      {canManage && <SupportAccess base={base} />}
      {ownRole === 'owner' && <section className="workspace-section"><h2>Export organization data</h2><DataExport path={`${base}/exports`} scope="organization" /></section>}
      <section className="workspace-section"><h2>Leave organization</h2><p className="mb-4 max-w-prose text-sm text-text-muted">Leaving removes your access to this organization. Your global account and other memberships remain available. An organization must retain an active owner.</p><Button variant="outline" disabled={busy} onClick={() => setLeaving(true)}>Leave {organization.name}</Button></section>
      {ownRole === 'owner' && <OrganizationDangerZone organization={organization} />}
    </>}
    {change && <ReasonDialog requireReason={false} title={change.label} description={`${change.member.user.email}: ${change.updates.membership_role ? `change organization role to ${change.updates.membership_role}` : `set membership to ${change.updates.status}`}. Existing records are retained. HR permissions are assigned separately.`} action="Confirm membership change" onClose={() => setChange(null)} onConfirm={async () => {
      const request = sequence.current;
      await api.request(`${base}/members/${change.member.membership_id}`, { method: 'PATCH', data: change.updates });
      if (request !== sequence.current) return;
      if (change.member.user_id === user?.user_id) await selectOrganization(activeOrganizationId);
      else { notify.success('Membership updated.'); await load(); }
    }} />}
    {leaving && <ReasonDialog requireReason={false} title="Leave organization" description={`You will lose access to ${organization?.name}. Your global account and retained organization records are preserved.`} action="Confirm leaving" onClose={() => setLeaving(false)} onConfirm={async () => { await api.post(`${base}/leave`, {}); await selectOrganization(null); }} />}
  </main>;
}
