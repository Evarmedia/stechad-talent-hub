import { useEffect, useRef, useState } from 'react';
import { Input } from '@stechad/ui/input';
import { Label } from '@stechad/ui/label';
import api from '@stechad/platform-client/apiService';
import { getErrorMessage } from '@stechad/platform-client/errors';
import ReasonDialog from '@stechad/ui/ReasonDialog';

type Person = { user_id: string; email: string; first_name?: string | null; last_name?: string | null; is_active?: boolean; is_verified?: boolean };
const userId = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const fullName = (person: Person) => [person.first_name, person.last_name].filter(Boolean).join(' ');
// Only these accounts can receive a grant; the server checks again.
const unavailable = (person: Person) => person.is_active === false ? 'Suspended' : person.is_verified === false ? 'Email not verified' : '';

export default function GrantDialog({ onClose, onGranted, onAuthorizationChanged }: { onClose: () => void; onGranted: () => void; onAuthorizationChanged: () => void }) {
  const [roles, setRoles] = useState<{ role_id: string; name: string }[]>([]);
  const [query, setQuery] = useState(''), [person, setPerson] = useState<Person | null>(null);
  const [results, setResults] = useState<Person[]>([]), [searching, setSearching] = useState(false), [searchError, setSearchError] = useState('');
  const [roleId, setRoleId] = useState(''), [error, setError] = useState(''), [invalid, setInvalid] = useState('');
  const sequence = useRef(0);
  useEffect(() => {
    let alive = true;
    void api.get('platform/roles').then(response => { if (alive) setRoles(response.data.roles); }).catch(cause => { if (alive) setError(getErrorMessage(cause)); });
    return () => { alive = false; };
  }, []);
  // A pasted user ID is used as is; anything else searches accounts by email or name.
  const pasted = userId.test(query.trim()) ? query.trim() : '';
  useEffect(() => {
    const request = ++sequence.current;
    const term = query.trim();
    setResults([]); setSearchError('');
    if (person || pasted || term.length < 2) { setSearching(false); return; }
    setSearching(true);
    const timer = setTimeout(() => {
      void api.get('platform/users', { search: term, limit: 8 })
        .then(response => { if (request === sequence.current) setResults(response.data.users || []); })
        .catch(cause => { if (request === sequence.current) setSearchError(getErrorMessage(cause, 'Search is unavailable. Paste the user ID instead.')); })
        .finally(() => { if (request === sequence.current) setSearching(false); });
    }, 250);
    return () => clearTimeout(timer);
  }, [query, person, pasted]);
  const chosenId = person?.user_id || pasted;
  const choose = (next: Person) => { if (unavailable(next)) return; setPerson(next); setQuery(''); setInvalid(''); setError(''); };
  const validate = () => {
    const field = !chosenId ? 'grant-user' : !roleId ? 'grant-role' : '';
    setInvalid(field);
    setError(field === 'grant-user' ? 'Choose a person from the search results, or paste their user ID.' : field ? 'Choose a platform role.' : '');
    if (field) document.getElementById(field)?.focus();
    return !field;
  };
  const grant = async (reason: string) => {
    try { await api.post('platform/grants', { user_id: chosenId, role_id: roleId, reason }); onGranted(); }
    catch (cause) { if (['MFA_REQUIRED', 'MFA_EXPIRED', 'PLATFORM_ACCESS_DENIED'].includes(cause?.code)) onAuthorizationChanged(); throw cause; }
  };
  const describedBy = ['grant-user-help', invalid === 'grant-user' ? 'grant-error' : ''].filter(Boolean).join(' ');
  return <ReasonDialog title="Grant platform role" action="Grant platform role" description="Grant internal administration access to an existing active, verified identity. HR roles do not change." onConfirm={grant} onClose={onClose} validate={validate}>
    <div className="space-y-2">
      <Label htmlFor="grant-user">Person</Label>
      {person ? <div className="flex items-center justify-between gap-3 rounded-md border bg-muted/30 px-3 py-2 text-sm">
        <span className="min-w-0"><span className="block truncate font-medium">{fullName(person) || person.email}</span>{fullName(person) && <span className="block truncate text-muted-foreground">{person.email}</span>}</span>
        <button type="button" id="grant-user" aria-label="Change person" className="shrink-0 rounded-md border-0 bg-transparent px-2 py-1 text-sm font-medium text-primary hover:bg-primary/10" onClick={() => { setPerson(null); setTimeout(() => document.getElementById('grant-user')?.focus()); }}>Change</button>
      </div> : <>
        <Input id="grant-user" role="combobox" aria-expanded={results.length > 0} aria-controls="grant-user-results" aria-autocomplete="list" autoComplete="off" placeholder="Search by email or name" aria-invalid={invalid === 'grant-user'} aria-describedby={describedBy} value={query}
          onChange={event => { setQuery(event.target.value); setInvalid(''); }}
          // Enter picks the only available match instead of submitting the dialog half-filled.
          onKeyDown={event => { if (event.key === 'Enter' && !pasted) { event.preventDefault(); const usable = results.filter(row => !unavailable(row)); if (usable.length === 1) choose(usable[0]); } }} />
        {searching && <p role="status" className="text-xs text-muted-foreground">Searching…</p>}
        {searchError && <p className="text-xs text-destructive">{searchError}</p>}
        {pasted && <p className="text-xs text-muted-foreground">Using user ID {pasted}.</p>}
        {results.length > 0 && <ul id="grant-user-results" role="listbox" aria-label="Matching people" className="max-h-56 divide-y overflow-y-auto rounded-md border">
          {results.map(row => { const reason = unavailable(row); return <li key={row.user_id} role="option" aria-selected={false} aria-disabled={Boolean(reason)} tabIndex={reason ? -1 : 0}
            className={`flex items-center justify-between gap-3 px-3 py-2 text-sm ${reason ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:bg-muted focus:bg-muted focus:outline-none'}`}
            onClick={() => choose(row)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose(row); } }}>
            <span className="min-w-0"><span className="block truncate font-medium">{fullName(row) || row.email}</span>{fullName(row) && <span className="block truncate text-xs text-muted-foreground">{row.email}</span>}</span>
            {reason && <span className="shrink-0 text-xs text-muted-foreground">{reason}</span>}
          </li>; })}
        </ul>}
        {!searching && !searchError && !pasted && query.trim().length >= 2 && !results.length && <p className="text-xs text-muted-foreground">No accounts match “{query.trim()}”.</p>}
      </>}
      <p id="grant-user-help" className="text-xs text-muted-foreground">Search by email or name, or paste a user ID from the Identities list. Only active, verified accounts can receive a platform role.</p>
    </div>
    <div className="space-y-2"><Label htmlFor="grant-role">Platform role</Label><select id="grant-role" aria-invalid={invalid === 'grant-role'} aria-describedby={invalid === 'grant-role' ? 'grant-error' : undefined} className="h-10 w-full rounded-md border px-3 text-sm focus-visible:outline-primary" value={roleId} onChange={event => setRoleId(event.target.value)}><option value="">Choose a role</option>{roles.map(role => <option key={role.role_id} value={role.role_id}>{role.name}</option>)}</select></div>
    {error && <p id="grant-error" role="alert" className="text-sm text-destructive">{error}</p>}
  </ReasonDialog>;
}
