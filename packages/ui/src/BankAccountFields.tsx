import { useEffect, useRef, useState } from 'react';
import { Button } from './components/button';
import { Input } from './components/input';
import { Label } from './components/label';
import api from '@stechad/platform-client/apiService';
import { getErrorMessage } from '@stechad/platform-client/errors';

export type FoundAccount = { bank_code: string; account_number: string; account_name: string; name_differs?: boolean };

// A Nigerian bank account: a bank, ten digits, and the bank's own name for it. `path` is the API that knows the banks, and `about`
// goes along with each look-up. `onFound` gets the account once the bank has named it, and null again as soon as something changes.
export default function BankAccountFields({ path, about, choose = 'Choose the bank', autoFocus, disabled, onFound, onTyped, onRefused }: {
  path: string; about?: { organization_id: string }; choose?: string; autoFocus?: boolean; disabled?: boolean;
  onFound: (account: FoundAccount | null) => void; onTyped?: (typed: boolean) => void; // onTyped: whether something is filled in
  onRefused?: (cause: unknown) => void; // the list or a look-up failed, for a page that has to do more than show it
}) {
  const [banks, setBanks] = useState<{ code: string; name: string }[] | null>(null), [unlisted, setUnlisted] = useState(''), [asked, setAsked] = useState(0);
  const [bank, setBank] = useState(''), [number, setNumber] = useState('');
  const [name, setName] = useState(''), [lookup, setLookup] = useState(''), [again, setAgain] = useState(0);
  const complete = Boolean(bank) && number.length === 10, typed = Boolean(bank || number);
  const latest = useRef({ about, onFound, onRefused });
  useEffect(() => { latest.current = { about, onFound, onRefused }; });
  useEffect(() => {
    let current = true; setUnlisted('');
    void api.get(`${path}/banks`).then(response => { if (current) setBanks(response.data); }).catch(cause => { if (current) { setUnlisted(getErrorMessage(cause)); latest.current.onRefused?.(cause); } });
    return () => { current = false; };
  }, [path, asked]);
  useEffect(() => { onTyped?.(typed); return () => onTyped?.(false); }, [onTyped, typed]);
  // The name appears as soon as the bank and ten digits are in, so a wrong digit is caught before saving.
  useEffect(() => {
    setName(''); setLookup(''); latest.current.onFound(null);
    if (!complete) return;
    let current = true; const account = { bank_code: bank, account_number: number };
    // A short wait, because lookups are limited to 10 a minute and arrow keys step through every bank.
    const timer = setTimeout(() => void api.post(`${path}/bank-lookup`, { ...account, ...latest.current.about })
      .then(response => { if (current) { setName(response.data.account_name); latest.current.onFound({ ...account, ...response.data }); } })
      .catch(cause => { if (current) { setLookup(getErrorMessage(cause)); latest.current.onRefused?.(cause); } }), 400);
    return () => { current = false; clearTimeout(timer); };
  }, [path, complete, bank, number, again]);
  if (unlisted) return <div role="alert" className="space-y-3 text-sm"><p>Could not load the list of banks. {unlisted}</p><Button type="button" size="sm" variant="outline" onClick={() => setAsked(value => value + 1)}>Try again</Button></div>;
  return <>
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-1.5"><Label htmlFor="bank-code">Bank</Label><select id="bank-code" className="h-10 w-full px-3 text-sm" autoFocus={autoFocus} disabled={disabled} value={bank} onChange={event => setBank(event.target.value)}><option value="">{banks ? choose : 'Loading banks…'}</option>{banks?.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}</select></div>
      <div className="min-w-0 space-y-1.5"><Label htmlFor="bank-number">Account number</Label><Input id="bank-number" aria-describedby="bank-number-note" inputMode="numeric" autoComplete="off" className="font-mono tabular-nums" disabled={disabled} value={number} onChange={event => setNumber(event.target.value.replace(/\D/g, '').slice(0, 10))} /><p id="bank-number-note" className="text-xs text-muted-foreground">{number.length} of 10 digits</p></div>
    </div>
    <div aria-live="polite" className="min-h-6 text-sm">
      {name ? <p>Account name: <span className="font-semibold">{name}</span></p> : lookup ? <p className="text-destructive">{lookup} <Button type="button" variant="link" className="h-auto border-0 bg-transparent p-0 underline" onClick={() => setAgain(value => value + 1)}>Check again</Button></p> : complete ? <p className="text-muted-foreground">Checking the account name…</p> : <p className="text-muted-foreground">The account name appears here once both are filled in.</p>}
    </div>
  </>;
}
