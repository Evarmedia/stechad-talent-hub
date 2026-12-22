import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@stechad/ui/button';
import { Card, CardContent, CardHeader } from '@stechad/ui/card';
import { Input } from '@stechad/ui/input';
import { Label } from '@stechad/ui/label';
import ReasonDialog from '@stechad/ui/ReasonDialog';
import api from '@stechad/platform-client/apiService';
import { getErrorMessage } from '@stechad/platform-client/errors';
import { notify } from '@stechad/ui/sonner';
import { isAuthorizationChange } from './authorizationChange';
import type { PlatformIdentity } from './PlatformApp';

type Slot = { model: string; input_usd_per_mtok: number; output_usd_per_mtok: number };
export type AiSettings = {
  enabled: boolean; primary: string; fallback_enabled: boolean; fallback_order: string[];
  providers: Record<string, { enabled: boolean; fast: Slot; smart: Slot }>;
  spend_cap_usd: number; legacy_cap: number; default_cap: number; assistant_daily_messages: number;
};
type Usage = { requests: number; cost_usd: number };
export type AiView = {
  settings: AiSettings;
  providers: { key: string; name: string; capabilities: string[]; configured: boolean; models?: string[] | null }[];
  spend: { month_start: string; spent_usd: number; cap_usd: number };
  usage: { requests: number; failed: number; fell_back: number; by_provider: (Usage & { provider_key: string | null })[]; by_task: (Usage & { task_key: string })[] };
};
const usd = (value: number) => `$${value.toFixed(value && value < 1 ? 4 : 2)}`;
const slotLabel = { fast: 'Fast model', smart: 'Smart model' } as const;
// The providers tried after the primary, in order: the saved order first, then any not listed yet.
const fallbacks = (settings: AiSettings) => [...new Set([...settings.fallback_order, ...Object.keys(settings.providers)])].filter(key => key !== settings.primary);

// Platform-wide AI: which provider answers, what falls back, prices and the monthly caps.
// platform.ai.read sees it; only platform.ai.manage (super admins) can save.
export default function PlatformAI({ identity, onAuthorizationChanged }: { identity: PlatformIdentity; onAuthorizationChanged: () => void }) {
  const canManage = identity.permissions.includes('platform.ai.manage');
  const [data, setData] = useState<AiView | null>(null), [draft, setDraft] = useState<AiSettings | null>(null);
  const [loading, setLoading] = useState(true), [error, setError] = useState(''), [invalid, setInvalid] = useState(''), [saving, setSaving] = useState(false), [reload, setReload] = useState(0);
  const sequence = useRef(0);
  const show = useCallback((view: AiView) => { setData(view); setDraft(structuredClone(view.settings)); }, []);
  useEffect(() => {
    const request = ++sequence.current; setLoading(true); setError('');
    document.title = 'AI | STECHAD internal administration';
    void api.get('platform/ai').then(response => { if (request === sequence.current) show(response.data); })
      .catch(cause => { if (request !== sequence.current) return; if (isAuthorizationChange(cause)) onAuthorizationChanged(); else setError(getErrorMessage(cause)); })
      .finally(() => { if (request === sequence.current) setLoading(false); });
    return () => { sequence.current = request + 1; };
  }, [reload, show, onAuthorizationChanged]);
  const set = (change: Partial<AiSettings>) => setDraft(current => current && ({ ...current, ...change }));
  const setProvider = (key: string, change: Partial<AiSettings['providers'][string]>) => setDraft(current => current && ({ ...current, providers: { ...current.providers, [key]: { ...current.providers[key], ...change } } }));
  const moveEarlier = (key: string) => { if (!draft) return; const order = fallbacks(draft), at = order.indexOf(key); [order[at - 1], order[at]] = [order[at], order[at - 1]]; set({ fallback_order: order }); };
  const numeric = (id: string, label: string, value: number, onChange: (value: number) => void, step = '1') => <div className="space-y-2"><Label htmlFor={id}>{label}</Label><Input id={id} type="number" min="0" step={step} value={Number.isFinite(value) ? value : ''} aria-invalid={invalid === id} onChange={event => onChange(event.target.value === '' ? NaN : Number(event.target.value))} /></div>;
  // Fields in the order they appear on the page, so focus goes to the first invalid one shown.
  const check = () => {
    if (!draft || !data) return false;
    const ok = (value: number, whole = false) => Number.isFinite(value) && value >= 0 && (!whole || Number.isInteger(value));
    const fields: [string, boolean][] = [
      ...data.providers.filter(provider => draft.providers[provider.key]).flatMap(({ key }) => (['fast', 'smart'] as const).flatMap(slot => { const value = draft.providers[key][slot]; return [[`ai-${key}-${slot}-model`, /^[\w.:/-]{1,100}$/.test(value.model)], [`ai-${key}-${slot}-input`, ok(value.input_usd_per_mtok)], [`ai-${key}-${slot}-output`, ok(value.output_usd_per_mtok)]] as [string, boolean][]; })),
      ['ai-spend-cap', ok(draft.spend_cap_usd)], ['ai-default-cap', ok(draft.default_cap, true)], ['ai-legacy-cap', ok(draft.legacy_cap, true)], ['ai-assistant-cap', ok(draft.assistant_daily_messages, true)],
    ];
    const bad = fields.find(([, valid]) => !valid)?.[0];
    if (bad) { setInvalid(bad); document.getElementById(bad)?.focus(); return false; }
    setInvalid(''); return true;
  };
  const name = (key: string | null) => data?.providers.find(provider => provider.key === key)?.name || key || 'No provider';
  const changed = !!draft && !!data && JSON.stringify(draft) !== JSON.stringify(data.settings);
  return <Card><CardHeader><h1 tabIndex={-1} className="text-2xl font-semibold">AI</h1></CardHeader><CardContent className="space-y-6">
    <p className="max-w-2xl text-sm text-muted-foreground">Settings for every organization. Provider keys live in the server environment, not here. Prices feed the spend estimate only: set them from each provider's price list before using paid keys.</p>
    {loading && <p role="status">Loading AI settings…</p>}{error && <div role="alert" className="text-destructive"><p>{error}</p><Button variant="outline" onClick={() => setReload(value => value + 1)}>Retry</Button></div>}
    {data && draft && <>
      <section aria-labelledby="ai-month" className="space-y-3"><h2 id="ai-month" className="text-xl font-semibold">This month</h2>
        <p className="text-sm">Spent {usd(data.spend.spent_usd)} of {usd(data.spend.cap_usd)} · {data.usage.requests} {data.usage.requests === 1 ? 'request' : 'requests'} · {data.usage.failed} failed · {data.usage.fell_back} answered by a fallback provider</p>
        {data.spend.spent_usd >= data.spend.cap_usd && <p role="alert" className="text-sm text-destructive">The spend cap is reached, so AI is paused for every organization until next month. Raise the cap to resume it.</p>}
        {data.usage.requests > 0 && <div className="grid gap-4 sm:grid-cols-2">{([['By provider', data.usage.by_provider.map(row => [name(row.provider_key), row] as const)], ['By feature', data.usage.by_task.map(row => [row.task_key, row] as const)]] as const).map(([caption, rows]) => <table key={caption} className="w-full text-sm"><caption className="text-left font-medium">{caption}</caption><thead><tr><th className="text-left font-normal text-muted-foreground">Name</th><th className="text-right font-normal text-muted-foreground">Requests</th><th className="text-right font-normal text-muted-foreground">Cost</th></tr></thead><tbody>{rows.map(([label, row]) => <tr key={label}><td>{label}</td><td className="text-right">{row.requests}</td><td className="text-right">{usd(row.cost_usd)}</td></tr>)}</tbody></table>)}</div>}
      </section>
      <form noValidate className="space-y-6" onSubmit={event => { event.preventDefault(); if (check()) setSaving(true); }}>
        <fieldset disabled={!canManage} className="space-y-6">
          {!canManage && <p className="text-sm text-muted-foreground">Only a platform super admin can change these settings.</p>}
          <section aria-labelledby="ai-routing" className="space-y-3"><h2 id="ai-routing" className="text-xl font-semibold">Providers</h2>
            <label className="flex gap-3 text-sm"><input type="checkbox" checked={draft.enabled} onChange={event => set({ enabled: event.target.checked })} />AI features are on for every organization</label>
            <div className="max-w-xs space-y-2"><Label htmlFor="ai-primary">Primary provider</Label><select id="ai-primary" className="h-10 w-full rounded-md border px-3 text-sm" value={draft.primary} onChange={event => set({ primary: event.target.value })}>{data.providers.map(provider => <option key={provider.key} value={provider.key}>{provider.name}</option>)}</select></div>
            <label className="flex gap-3 text-sm"><input type="checkbox" checked={draft.fallback_enabled} onChange={event => set({ fallback_enabled: event.target.checked })} />If the primary provider is busy, down or declines, try the next provider</label>
            {draft.fallback_enabled && <ol aria-label="Fallback order" className="list-decimal space-y-1 pl-6 text-sm">{fallbacks(draft).map((key, index) => <li key={key}><span className="inline-flex items-center gap-2">{name(key)}{index > 0 && <Button type="button" size="sm" variant="ghost" onClick={() => moveEarlier(key)}>Move up<span className="sr-only"> {name(key)}</span></Button>}</span></li>)}</ol>}
          </section>
          <div className="grid gap-4 lg:grid-cols-3">{data.providers.filter(provider => draft.providers[provider.key]).map(provider => <fieldset key={provider.key} className="space-y-3 rounded-md border p-4"><legend className="px-1 font-semibold">{provider.name}</legend>
            <p className={`text-sm ${provider.configured ? '' : 'text-destructive'}`}>{provider.configured ? 'Key configured' : 'Key not set in the server environment'}</p>
            {provider.models?.length ? <p className="text-xs text-muted-foreground">Models this key can see. A listed model can still be refused; failed requests show in This month.</p> : provider.configured ? <p className="text-xs text-muted-foreground">The model list couldn't be loaded, so type the model name.</p> : null}
            <label className="flex gap-3 text-sm"><input type="checkbox" checked={draft.providers[provider.key].enabled} onChange={event => setProvider(provider.key, { enabled: event.target.checked })} />Use this provider</label>
            {(['fast', 'smart'] as const).map(slot => { const value = draft.providers[provider.key][slot], update = (change: Partial<Slot>) => setProvider(provider.key, { [slot]: { ...value, ...change } }); return <div key={slot} className="space-y-2">
              <div className="space-y-2"><Label htmlFor={`ai-${provider.key}-${slot}-model`}>{slotLabel[slot]}</Label>{provider.models?.length
                ? <select id={`ai-${provider.key}-${slot}-model`} className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={value.model} aria-invalid={invalid === `ai-${provider.key}-${slot}-model`} onChange={event => update({ model: event.target.value })}>{(provider.models.includes(value.model) ? provider.models : [value.model, ...provider.models]).map(model => <option key={model} value={model}>{provider.models!.includes(model) ? model : `${model} (not offered for this key)`}</option>)}</select>
                : <Input id={`ai-${provider.key}-${slot}-model`} value={value.model} maxLength={100} aria-invalid={invalid === `ai-${provider.key}-${slot}-model`} onChange={event => update({ model: event.target.value.trim() })} />}</div>
              <div className="grid grid-cols-2 gap-2">{numeric(`ai-${provider.key}-${slot}-input`, 'Input, $ per 1M tokens', value.input_usd_per_mtok, input => update({ input_usd_per_mtok: input }), 'any')}{numeric(`ai-${provider.key}-${slot}-output`, 'Output, $ per 1M tokens', value.output_usd_per_mtok, output => update({ output_usd_per_mtok: output }), 'any')}</div>
            </div>; })}
          </fieldset>)}</div>
          <section aria-labelledby="ai-caps" className="space-y-3"><h2 id="ai-caps" className="text-xl font-semibold">Caps</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{numeric('ai-spend-cap', 'Monthly spend cap (USD)', draft.spend_cap_usd, value => set({ spend_cap_usd: value }), 'any')}{numeric('ai-default-cap', 'Requests per organization a month, plans without their own limit', draft.default_cap, value => set({ default_cap: value }))}{numeric('ai-legacy-cap', 'Requests per organization a month, Preserved legacy HR', draft.legacy_cap, value => set({ legacy_cap: value }))}{numeric('ai-assistant-cap', 'Assistant messages per person a day', draft.assistant_daily_messages, value => set({ assistant_daily_messages: value }))}</div>
            <p className="text-sm text-muted-foreground">Super admins are emailed at 80% and 100% of the spend cap; at 100% AI pauses until next month. New plan versions set their own request limit in the plan editor.</p>
          </section>
          {invalid && <p role="alert" className="text-sm text-destructive">{invalid.endsWith('-model') ? 'Enter a model name using letters, numbers and . : / - _ only.' : invalid === 'ai-assistant-cap' ? 'Enter a whole number of messages, 0 or more.' : invalid.endsWith('-cap') && invalid !== 'ai-spend-cap' ? 'Enter a whole number of requests, 0 or more.' : 'Enter an amount of 0 or more.'}</p>}
          {canManage && <div className="flex gap-2"><Button disabled={!changed}>Save AI settings</Button><Button type="button" variant="ghost" disabled={!changed} onClick={() => { setDraft(structuredClone(data.settings)); setInvalid(''); }}>Discard changes</Button></div>}
        </fieldset>
      </form>
    </>}
    {saving && draft && <ReasonDialog title="Save AI settings" description="The new settings apply to the next AI request in every organization." action="Save settings" onClose={() => setSaving(false)} onConfirm={async reason => {
      try { const response = await api.request('platform/ai', { method: 'PUT', data: { settings: { ...draft, fallback_order: fallbacks(draft) }, reason } }); show(response.data); notify.success('AI settings saved.'); }
      catch (cause) { if (isAuthorizationChange(cause)) onAuthorizationChanged(); throw cause; }
    }} />}
  </CardContent></Card>;
}
