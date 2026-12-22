import { useEffect, useState } from 'react';
import { TrendingUp, TriangleAlert } from 'lucide-react';
import api from '@stechad/platform-client/apiService';
import { getErrorMessage } from '@stechad/platform-client/errors';
import { isAuthorizationChange } from './authorizationChange';

type Account = { organization_id: string; name: string; slug: string; reasons: string[] };
type Signals = { churn: Account[]; upsell: Account[] };

// Accounts to watch, above the Organizations table: churn risks and upsell signals from fixed rules (no AI).
// Choosing an organization shows its row in the table below, with its usual actions.
export default function AccountsToWatch({ onShow, onAuthorizationChanged }: { onShow: (slug: string) => void; onAuthorizationChanged: () => void }) {
  const [signals, setSignals] = useState<Signals | null>(null), [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    void api.get('platform/accounts-to-watch').then(response => { if (live) setSignals({ churn: response.data?.churn || [], upsell: response.data?.upsell || [] }); })
      .catch(cause => { if (!live) return; if (isAuthorizationChange(cause)) onAuthorizationChanged(); else setError(getErrorMessage(cause)); });
    return () => { live = false; };
  }, [onAuthorizationChanged]);
  const list = (title: string, icon: JSX.Element, accounts: Account[], empty: string) => <section aria-label={title} className="space-y-2 rounded-md border p-4">
    <h3 className="flex items-center gap-2 text-sm font-medium">{icon}{title}<span className="text-muted-foreground">({accounts.length})</span></h3>
    {!accounts.length ? <p className="text-sm text-muted-foreground">{empty}</p> : <ul className="space-y-2">{accounts.map(account => <li key={account.organization_id} className="text-sm">
      <button type="button" className="border-0 bg-transparent p-0 text-left font-medium text-primary underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" onClick={() => onShow(account.slug)}>{account.name}</button>
      <span className="block text-muted-foreground">{account.reasons.join(' · ')}</span>
    </li>)}</ul>}
  </section>;
  return <section aria-labelledby="accounts-to-watch" className="space-y-3">
    <div><h2 id="accounts-to-watch" className="text-lg font-semibold">Accounts to watch</h2><p className="text-sm text-muted-foreground">From fixed rules, checked when you open this page. Choose an organization to show it below.</p></div>
    {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : !signals ? <p role="status" className="text-sm">Checking accounts…</p>
      : <div className="grid gap-3 md:grid-cols-2">
        {list('Churn risk', <TriangleAlert aria-hidden="true" className="size-4 text-amber-600" />, signals.churn, 'No accounts at risk.')}
        {list('Upsell', <TrendingUp aria-hidden="true" className="size-4 text-emerald-600" />, signals.upsell, 'No accounts near their plan limits.')}
      </div>}
  </section>;
}
