import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@stechad/ui/button';
import ReasonDialog from '@stechad/ui/ReasonDialog';
import api from '@stechad/platform-client/apiService';
import { getErrorMessage } from '@stechad/platform-client/errors';
import { notify } from '@stechad/ui/sonner';

export type OrganizationAi = { enabled: boolean; can_manage: boolean; platform_enabled: boolean; spend_paused: boolean; included: boolean; allowance: { used: number; limit: number; period_end: string } | null };
const day = (value: string) => new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });

// AI features for the whole organization: on by default; owners and admins can turn them off.
export default function OrganizationAI({ base }: { base: string }) {
  const [state, setState] = useState<OrganizationAi | null>(null), [error, setError] = useState(''), [confirming, setConfirming] = useState(false);
  const sequence = useRef(0);
  const load = useCallback(async () => {
    const request = ++sequence.current; setError('');
    try { const response = await api.get(`${base}/ai`); if (request === sequence.current) setState(response.data); }
    catch (cause) { if (request === sequence.current) setError(getErrorMessage(cause)); }
  }, [base]);
  useEffect(() => { void load(); const request = sequence.current; return () => { sequence.current = request + 1; }; }, [load]);
  const status = !state ? '' : !state.included ? 'Your plan does not include AI features.' : !state.platform_enabled ? 'AI features are paused for everyone by STECHAD. Everything else works as usual.' : !state.enabled ? 'Off for everyone in this organization.' : state.spend_paused ? 'AI is paused until next month. Everything else works as usual.' : 'On for everyone in this organization.';
  return <section id="ai-features" className="workspace-section" aria-labelledby="ai-features-title">
    <h2 id="ai-features-title">AI features</h2>
    <p className="mb-4 max-w-prose text-sm text-text-muted">AI drafts text and reads documents to save time; a person always reviews the result. What a feature needs is sent to an AI provider listed in the Privacy Policy, and only a record of the request is kept.</p>
    {error && <div role="alert" className="mb-4 text-sm text-destructive"><p>{error}</p><Button size="sm" variant="outline" onClick={() => void load()}>Retry</Button></div>}
    {state && <>
      <p>{status}</p>
      {state.included && state.allowance && <p className="text-sm text-text-muted">{state.allowance.used} of {state.allowance.limit} AI requests used this billing period. Resets {day(state.allowance.period_end)}.</p>}
      {state.can_manage && state.included && <Button className="mt-4" variant="outline" onClick={() => setConfirming(true)}>{state.enabled ? 'Turn off AI features' : 'Turn on AI features'}</Button>}
    </>}
    {confirming && state && <ReasonDialog requireReason={false} title={state.enabled ? 'Turn off AI features' : 'Turn on AI features'}
      description={state.enabled ? 'No one in this organization can use AI features until an owner or administrator turns them back on. Nothing else changes.' : 'Everyone in this organization can use AI features again, within your plan’s monthly AI requests.'}
      action={state.enabled ? 'Turn off' : 'Turn on'} onClose={() => setConfirming(false)} onConfirm={async () => {
        const response = await api.request(`${base}/ai`, { method: 'PATCH', data: { enabled: !state.enabled } });
        setState(response.data); notify.success(response.data.enabled ? 'AI features turned on.' : 'AI features turned off.');
      }} />}
  </section>;
}
