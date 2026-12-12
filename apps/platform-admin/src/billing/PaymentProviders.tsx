import { useCallback, useEffect, useRef, useState } from 'react';
import { isAuthorizationChange } from '../authorizationChange';
import { Button } from '@stechad/ui/button';
import ReasonDialog from '@stechad/ui/ReasonDialog';
import api from '@stechad/platform-client/apiService';
import { getErrorMessage } from '@stechad/platform-client/errors';

export type PaymentProvider = { provider_key: string; name: string; enabled: boolean; configuration: 'configured' | 'missing' | 'invalid' | 'test_mode_blocked'; mode: string | null; automatic_renewal_supported: boolean; updated_at: string | null };
const configurationText = { configured: 'Keys configured', missing: 'Keys not set in the server environment', invalid: 'Keys set but invalid', test_mode_blocked: 'Test keys are not allowed in production. Set live keys to take payments.' } as const;

export default function PaymentProviders({ canManage, onAuthorizationChanged }: { canManage: boolean; onAuthorizationChanged: () => void }) {
  const [providers, setProviders] = useState<PaymentProvider[]>([]), [loading, setLoading] = useState(true);
  const [error, setError] = useState(''), [message, setMessage] = useState(''), [target, setTarget] = useState<PaymentProvider | null>(null), [reload, setReload] = useState(0);
  const sequence = useRef(0);
  const fail = useCallback((cause: unknown) => { if (isAuthorizationChange(cause)) onAuthorizationChanged(); else setError(getErrorMessage(cause)); }, [onAuthorizationChanged]);
  useEffect(() => {
    const request = ++sequence.current; setLoading(true); setError('');
    void api.get('platform/billing/providers').then(response => { if (request === sequence.current) setProviders(response.data.providers); }).catch(cause => { if (request === sequence.current) fail(cause); }).finally(() => { if (request === sequence.current) setLoading(false); });
    return () => { sequence.current = request + 1; };
  }, [reload, fail]);
  return <section className="space-y-4" aria-labelledby="payment-providers-heading">
    <h2 id="payment-providers-heading" className="text-xl font-semibold">Payment providers</h2>
    <p className="text-sm text-muted-foreground">Customers see only providers that are enabled and have keys configured. Disabling a provider stops new checkouts; payments already in progress still settle.</p>
    {loading && <p role="status">Loading payment providers…</p>}{error && <p role="alert" className="text-destructive">{error}</p>}{message && <p role="status">{message}</p>}
    <div className="grid gap-4 md:grid-cols-3">{providers.map(provider => <section key={provider.provider_key} className="space-y-2 rounded-md border p-4">
      <h3 className="font-semibold">{provider.name}</h3>
      <p className="text-sm">{provider.enabled ? 'Enabled' : 'Disabled'} · {configurationText[provider.configuration]}{provider.mode && provider.configuration !== 'test_mode_blocked' ? ` · ${provider.mode} mode` : ''}</p>
      <p className="text-sm">{provider.automatic_renewal_supported ? 'Supports automatic renewal' : 'Manual renewal only'}</p>
      {canManage && <Button variant="outline" onClick={() => { setMessage(''); setTarget(provider); }}>{provider.enabled ? 'Disable' : 'Enable'} {provider.name}</Button>}
    </section>)}</div>
    {target && <ReasonDialog title={`${target.enabled ? 'Disable' : 'Enable'} ${target.name}`} description={target.enabled ? `New checkouts with ${target.name} stop immediately. Payments already in progress still settle, and existing records are kept.` : `Customers can choose ${target.name} at checkout once its keys are configured.`} action={`${target.enabled ? 'Disable' : 'Enable'} provider`} onClose={() => setTarget(null)} onConfirm={async reason => {
      try { await api.request(`/platform/billing/providers/${target.provider_key}`, { method: 'PATCH', data: { enabled: !target.enabled, reason } }); setMessage(`${target.name} ${target.enabled ? 'disabled' : 'enabled'}.`); setReload(value => value + 1); }
      catch (cause) { fail(cause); throw cause; }
    }} />}
  </section>;
}
