import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, KeyRound, TriangleAlert } from 'lucide-react';
import { Badge } from '@stechad/ui/badge';
import { Button } from '@stechad/ui/button';
import { Card, CardContent } from '@stechad/ui/card';
import { Input } from '@stechad/ui/input';
import { Label } from '@stechad/ui/label';
import { Progress } from '@stechad/ui/progress';
import { Switch } from '@stechad/ui/switch';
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
const percent = (part: number, whole: number) => whole ? Math.min(100, Math.round((part / whole) * 100)) : 0;
const slotLabel = { fast: ['Fast model', 'Short tasks: drafts, filters, the Assistant'], smart: ['Smart model', 'Longer reading: CVs, receipts, vetting'] } as const;
const select = 'h-10 w-full rounded-md border bg-background px-3 text-sm';
const caption = 'text-xs font-medium uppercase tracking-wide text-muted-foreground';
// The providers tried after the primary, in order: the saved order first, then any not listed yet.
const fallbacks = (settings: AiSettings) => [...new Set([...settings.fallback_order, ...Object.keys(settings.providers)])].filter(key => key !== settings.primary);

// Platform-wide AI: which provider answers, what falls back, prices and the monthly caps.
// platform.ai.read sees it; only platform.ai.manage (super admins) can save.
export default function PlatformAI({ identity, onAuthorizationChanged }: { identity: PlatformIdentity; onAuthorizationChanged: () => void }) {
  const canManage = identity.permissions.includes('platform.ai.manage');
  const [data, setData] = useState<AiView | null>(null), [draft, setDraft] = useState<AiSettings | null>(null);
  const [loading, setLoading] = useState(true), [error, setError] = useState(''), [invalid, setInvalid] = useState(''), [saving, setSaving] = useState(false), [reload, setReload] = useState(0);
  // The provider row opened for editing. Viewers can't press buttons inside the disabled fieldset, so their rows are always open.
  const [editing, setEditing] = useState<string | null>(null);
  const sequence = useRef(0), focusNext = useRef('');
  const show = useCallback((view: AiView) => { setData(view); setDraft(structuredClone(view.settings)); }, []);
  useEffect(() => {
    const request = ++sequence.current; setLoading(true); setError('');
    document.title = 'AI | STECHAD internal administration';
    void api.get('platform/ai').then(response => { if (request === sequence.current) show(response.data); })
      .catch(cause => { if (request !== sequence.current) return; if (isAuthorizationChange(cause)) onAuthorizationChanged(); else setError(getErrorMessage(cause)); })
      .finally(() => { if (request === sequence.current) setLoading(false); });
    return () => { sequence.current = request + 1; };
  }, [reload, show, onAuthorizationChanged]);
  // An invalid price or model can sit in a closed provider row: open it first, then focus once it renders.
  useEffect(() => { const field = focusNext.current && document.getElementById(focusNext.current); if (field) { field.focus(); focusNext.current = ''; } });
  const set = (change: Partial<AiSettings>) => setDraft(current => current && ({ ...current, ...change }));
  const setProvider = (key: string, change: Partial<AiSettings['providers'][string]>) => setDraft(current => current && ({ ...current, providers: { ...current.providers, [key]: { ...current.providers[key], ...change } } }));
  const move = (key: string, by: -1 | 1) => { if (!draft) return; const order = fallbacks(draft), at = order.indexOf(key), to = at + by; if (to < 0 || to >= order.length) return; [order[at], order[to]] = [order[to], order[at]]; set({ fallback_order: order }); };
  const numeric = (id: string, value: number, onChange: (value: number) => void, step = '1', prefix?: string) => <div className="relative">{prefix && <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">{prefix}</span>}<Input id={id} type="number" min="0" step={step} className={prefix ? 'pl-7' : ''} value={Number.isFinite(value) ? value : ''} aria-invalid={invalid === id} onChange={event => onChange(event.target.value === '' ? NaN : Number(event.target.value))} /></div>;
  // Fields in the order they appear on the page, so focus goes to the first invalid one shown.
  const check = () => {
    if (!draft || !data) return false;
    const ok = (value: number, whole = false) => Number.isFinite(value) && value >= 0 && (!whole || Number.isInteger(value));
    const fields: [string, boolean, string?][] = [
      ...data.providers.filter(provider => draft.providers[provider.key]).flatMap(({ key }) => (['fast', 'smart'] as const).flatMap(slot => { const value = draft.providers[key][slot]; return [[`ai-${key}-${slot}-model`, /^[\w.:/-]{1,100}$/.test(value.model), key], [`ai-${key}-${slot}-input`, ok(value.input_usd_per_mtok), key], [`ai-${key}-${slot}-output`, ok(value.output_usd_per_mtok), key]] as [string, boolean, string][]; })),
      ['ai-spend-cap', ok(draft.spend_cap_usd)], ['ai-default-cap', ok(draft.default_cap, true)], ['ai-legacy-cap', ok(draft.legacy_cap, true)], ['ai-assistant-cap', ok(draft.assistant_daily_messages, true)],
    ];
    const bad = fields.find(([, valid]) => !valid);
    if (bad) { setInvalid(bad[0]); if (bad[2]) setEditing(bad[2]); focusNext.current = bad[0]; return false; }
    setInvalid(''); return true;
  };
  const name = (key: string | null) => data?.providers.find(provider => provider.key === key)?.name || key || 'No provider';
  const changed = !!draft && !!data && JSON.stringify(draft) !== JSON.stringify(data.settings);
  // A provider that cannot answer: no key in the server environment, or switched off here.
  const silent = (key: string) => !data?.providers.find(provider => provider.key === key)?.configured || !draft?.providers[key]?.enabled;
  const tile = (label: string, value: ReactNode, note: ReactNode, alert = false) => <div className={`rounded-lg border p-4 ${alert ? 'border-destructive/40 bg-destructive/5' : ''}`}><p className={caption}>{label}</p><p className={`mt-1 text-2xl font-semibold tabular-nums ${alert ? 'text-destructive' : ''}`}>{value}</p><div className="mt-1 text-xs text-muted-foreground">{note}</div></div>;

  return <Card><CardContent className="space-y-8 pt-6">
    <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
      <div className="space-y-1"><div className="flex flex-wrap items-center gap-3"><h1 tabIndex={-1} className="text-2xl font-semibold">AI</h1>{draft && <Badge variant={draft.enabled ? 'default' : 'outline'} className={draft.enabled ? 'text-white' : 'border-destructive/40 text-destructive'}>{draft.enabled ? 'On for every organization' : 'Off everywhere'}</Badge>}</div><p className="max-w-2xl text-sm text-muted-foreground">Settings for every organization. Provider keys live in the server environment, not here.</p></div>
      {draft && <div className="flex items-center gap-3"><Switch id="ai-enabled" checked={draft.enabled} disabled={!canManage} onCheckedChange={checked => set({ enabled: checked })} /><Label htmlFor="ai-enabled" className="font-semibold">AI features {draft.enabled ? 'on' : 'off'}</Label></div>}
    </header>
    {loading && <p role="status">Loading AI settings…</p>}{error && <div role="alert" className="text-destructive"><p>{error}</p><Button variant="outline" onClick={() => setReload(value => value + 1)}>Retry</Button></div>}
    {data && draft && <>
      {!draft.enabled && <p className="rounded-md bg-destructive/5 p-3 text-sm text-destructive">AI is hidden in every organization{changed ? ' once you save' : ''}. Nothing else changes.</p>}
      <section aria-labelledby="ai-month" className="space-y-4"><h2 id="ai-month" className="text-lg font-semibold">This month</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {tile('Spend', <>{usd(data.spend.spent_usd)}<span className="text-base font-normal text-muted-foreground"> of {usd(data.spend.cap_usd)}</span></>, <><Progress value={percent(data.spend.spent_usd, data.spend.cap_usd)} className="mb-1 h-1.5" aria-label="Spend against the monthly cap" />{percent(data.spend.spent_usd, data.spend.cap_usd)}% of the cap</>, data.spend.spent_usd >= data.spend.cap_usd)}
          {tile('Requests', data.usage.requests, 'Since the 1st, all organizations')}
          {tile('Failed', <>{data.usage.failed}{data.usage.requests > 0 && <span className="text-base font-normal"> · {percent(data.usage.failed, data.usage.requests)}%</span>}</>, 'Refused, invalid or provider down', data.usage.requests > 0 && percent(data.usage.failed, data.usage.requests) >= 20)}
          {tile('Answered by a fallback', data.usage.fell_back, draft.fallback_enabled ? 'Fallback is on' : 'Fallback is off')}
        </div>
        {data.spend.spent_usd >= data.spend.cap_usd && <p role="alert" className="text-sm text-destructive">The spend cap is reached, so AI requests are paused for every organization until next month. Raise the cap to resume them.</p>}
        {data.usage.requests > 0 && <div className="grid items-start gap-6 rounded-lg border p-4 md:grid-cols-2">{([['By provider', data.usage.by_provider.map(row => ({ label: name(row.provider_key), ...row }))], ['By feature', data.usage.by_task.map(row => ({ label: row.task_key.replace(/_/g, ' '), ...row }))]] as const).map(([title, rows]) => { const top = Math.max(1, ...rows.map(row => row.requests)); return <table key={title} className="w-full text-sm"><caption className="mb-2 text-left font-medium">{title}</caption><thead><tr className="text-xs text-muted-foreground"><th className="pb-1 text-left font-normal">Name</th><th className="pb-1 text-right font-normal">Requests</th><th className="pb-1 text-right font-normal">Cost</th></tr></thead><tbody>{[...rows].sort((a, b) => b.requests - a.requests).map(row => <tr key={row.label} className="border-t"><td className="py-2 pr-3"><span className="first-letter:uppercase">{row.label}</span><span aria-hidden="true" className="mt-1 block h-1.5 rounded-full bg-primary/70" style={{ width: `${(row.requests / top) * 100}%` }} /></td><td className="py-2 text-right tabular-nums">{row.requests}</td><td className="py-2 text-right tabular-nums">{usd(row.cost_usd)}</td></tr>)}</tbody></table>; })}</div>}
      </section>
      <form noValidate className="space-y-8" onSubmit={event => { event.preventDefault(); if (check()) setSaving(true); }}>
        <fieldset disabled={!canManage} className="min-w-0 space-y-8">
          {!canManage && <p className="text-sm text-muted-foreground">Only a platform super admin can change these settings.</p>}
          <section aria-labelledby="ai-routing" className="space-y-4"><h2 id="ai-routing" className="text-lg font-semibold">Routing</h2>
            <div className="flex flex-wrap items-stretch gap-2">
              <div className="min-w-56 rounded-lg border-2 border-primary p-3"><Label htmlFor="ai-primary" className="text-xs font-medium uppercase tracking-wide text-primary">Primary provider</Label><select id="ai-primary" className={`${select} mt-1`} value={draft.primary} onChange={event => set({ primary: event.target.value })}>{data.providers.map(provider => <option key={provider.key} value={provider.key}>{provider.name}</option>)}</select></div>
              {draft.fallback_enabled && <ol aria-label="Fallback order" className="contents">{fallbacks(draft).map((key, index, order) => <li key={key} className="flex items-center gap-2"><ArrowRight aria-hidden="true" className="text-muted-foreground" size={18} /><div className={`min-w-44 rounded-lg border p-3 ${silent(key) ? 'border-dashed' : ''}`}><p className={caption}>Fallback {index + 1}</p><p className="mt-1 font-medium">{name(key)}</p><div className="mt-2 flex items-center gap-1">{silent(key) ? <Badge variant="outline" className="border-destructive/40 text-destructive">Skipped</Badge> : <Badge variant="outline">Ready</Badge>}{canManage && <><Button type="button" size="icon" variant="ghost" className="ml-auto h-8 w-8" disabled={index === 0} onClick={() => move(key, -1)} aria-label={`Move ${name(key)} earlier`}><ArrowLeft aria-hidden="true" size={14} /></Button><Button type="button" size="icon" variant="ghost" className="h-8 w-8" disabled={index === order.length - 1} onClick={() => move(key, 1)} aria-label={`Move ${name(key)} later`}><ArrowRight aria-hidden="true" size={14} /></Button></>}</div></div></li>)}</ol>}
            </div>
            <div className="flex items-center gap-3"><Switch id="ai-fallback" checked={draft.fallback_enabled} onCheckedChange={checked => set({ fallback_enabled: checked })} /><Label htmlFor="ai-fallback">If the primary provider is busy, down or declines, try the fallbacks in order</Label></div>
            {silent(draft.primary) && <p className="flex items-center gap-2 text-sm text-destructive"><TriangleAlert aria-hidden="true" size={16} className="shrink-0" />{name(draft.primary)} has no key or is switched off, so every request goes to the fallbacks or fails.</p>}
            {draft.fallback_enabled && (() => { const order = fallbacks(draft), skipped = order.filter(silent); return skipped.length > 0 && <p className="flex items-center gap-2 text-sm text-amber-700"><TriangleAlert aria-hidden="true" size={16} className="shrink-0" />{skipped.length === order.length ? 'No fallback can answer right now: ' : 'Skipped: '}{skipped.map(name).join(' and ')} {skipped.length === 1 ? 'has no key or is' : 'have no key or are'} switched off.</p>; })()}
          </section>
          <section aria-labelledby="ai-providers" className="space-y-3"><h2 id="ai-providers" className="text-lg font-semibold">Providers</h2>
            <div className="overflow-x-auto rounded-lg border" role="region" aria-label="Providers table" tabIndex={0}><table className="w-full text-sm"><thead className="bg-muted text-left text-xs text-muted-foreground"><tr><th scope="col" className="p-3 font-medium">Provider</th><th scope="col" className="p-3 font-medium">Key</th><th scope="col" className="p-3 font-medium">In use</th><th scope="col" className="p-3 font-medium">Fast model</th><th scope="col" className="p-3 font-medium">Smart model</th><th scope="col" className="p-3"><span className="sr-only">Edit</span></th></tr></thead>
              <tbody>{data.providers.filter(provider => draft.providers[provider.key]).map(provider => { const settings = draft.providers[provider.key], open = !canManage || editing === provider.key; return [
                <tr key={provider.key} className="border-t"><td className="p-3 font-medium">{provider.name}{draft.primary === provider.key && <Badge className="ml-2 text-white">Primary</Badge>}</td>
                  <td className="p-3">{provider.configured ? <Badge variant="outline" className="gap-1 whitespace-nowrap border-emerald-600/40 text-emerald-700"><KeyRound aria-hidden="true" size={12} />Key set</Badge> : <Badge variant="outline" className="gap-1 whitespace-nowrap border-destructive/40 text-destructive"><TriangleAlert aria-hidden="true" size={12} />Key not set in the server environment</Badge>}</td>
                  <td className="p-3"><Switch aria-label={`Use ${provider.name}`} checked={settings.enabled} onCheckedChange={checked => setProvider(provider.key, { enabled: checked })} /></td>
                  <td className="p-3 font-mono text-xs">{settings.fast.model}</td><td className="p-3 font-mono text-xs">{settings.smart.model}</td>
                  <td className="p-3 text-right">{canManage && <Button type="button" variant="outline" size="sm" aria-expanded={open} aria-controls={`ai-${provider.key}-edit`} onClick={() => setEditing(open ? null : provider.key)}>{open ? 'Close' : 'Edit'}<span className="sr-only"> {provider.name}</span></Button>}</td></tr>,
                open && <tr key={`${provider.key}-edit`} id={`ai-${provider.key}-edit`} className="bg-muted/40"><td colSpan={6} className="p-4">
                  {provider.models?.length ? <p className="mb-3 text-xs text-muted-foreground">The models this key can see. A listed model can still be refused; failed requests show in This month.</p> : provider.configured ? <p className="mb-3 text-xs text-muted-foreground">The model list couldn't be loaded, so type the model name.</p> : <p className="mb-3 text-sm text-destructive">Add this provider's key to the server environment before relying on it.</p>}
                  <div className="grid gap-6 md:grid-cols-2">{(['fast', 'smart'] as const).map(slot => { const value = settings[slot], update = (change: Partial<Slot>) => setProvider(provider.key, { [slot]: { ...value, ...change } }), id = `ai-${provider.key}-${slot}`; return <div key={slot} className="space-y-3">
                    <div className="space-y-1.5"><Label htmlFor={`${id}-model`}>{slotLabel[slot][0]}</Label>{provider.models?.length
                      ? <select id={`${id}-model`} className={select} value={value.model} aria-invalid={invalid === `${id}-model`} onChange={event => update({ model: event.target.value })}>{(provider.models.includes(value.model) ? provider.models : [value.model, ...provider.models]).map(model => <option key={model} value={model}>{provider.models!.includes(model) ? model : `${model} (not offered for this key)`}</option>)}</select>
                      : <Input id={`${id}-model`} value={value.model} maxLength={100} aria-invalid={invalid === `${id}-model`} onChange={event => update({ model: event.target.value.trim() })} />}<p className="text-xs text-muted-foreground">{slotLabel[slot][1]}</p></div>
                    <div className="grid grid-cols-2 gap-2">{([['input', 'Input', 'input_usd_per_mtok'], ['output', 'Output', 'output_usd_per_mtok']] as const).map(([part, label, field]) => <div key={part} className="space-y-1.5"><Label htmlFor={`${id}-${part}`} className="text-xs">{label}, $ per 1M tokens</Label>{numeric(`${id}-${part}`, value[field], amount => update({ [field]: amount }), 'any')}</div>)}</div>
                  </div>; })}</div>
                </td></tr>,
              ]; })}</tbody></table></div>
            <p className="text-xs text-muted-foreground">Prices feed the spend estimate only. Set them from each provider's price list before using paid keys.</p>
          </section>
          <section aria-labelledby="ai-caps" className="space-y-3"><h2 id="ai-caps" className="text-lg font-semibold">Caps</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{([
              ['ai-spend-cap', 'Monthly spend cap (USD)', 'All organizations together. Super admins are emailed at 80% and 100%; at 100% requests pause until next month.', draft.spend_cap_usd, (value: number) => set({ spend_cap_usd: value }), 'any', '$'],
              ['ai-default-cap', 'Requests per organization a month, plans without their own limit', 'New plan versions set their own limit in the plan editor.', draft.default_cap, (value: number) => set({ default_cap: value }), '1', undefined],
              ['ai-legacy-cap', 'Requests per organization a month, Preserved legacy HR', 'Organizations on the preserved legacy plan.', draft.legacy_cap, (value: number) => set({ legacy_cap: value }), '1', undefined],
              ['ai-assistant-cap', 'Assistant messages per person a day', 'Resets at midnight in the attendance time zone.', draft.assistant_daily_messages, (value: number) => set({ assistant_daily_messages: value }), '1', undefined],
            ] as const).map(([id, label, hint, value, onChange, step, prefix]) => <div key={id} className="space-y-1.5"><Label htmlFor={id}>{label}</Label>{numeric(id, value, onChange, step, prefix)}<p className="text-xs text-muted-foreground">{hint}</p></div>)}</div>
          </section>
          {invalid && <p role="alert" className="text-sm text-destructive">{invalid.endsWith('-model') ? 'Enter a model name using letters, numbers and . : / - _ only.' : invalid === 'ai-assistant-cap' ? 'Enter a whole number of messages, 0 or more.' : invalid.endsWith('-cap') && invalid !== 'ai-spend-cap' ? 'Enter a whole number of requests, 0 or more.' : 'Enter an amount of 0 or more.'}</p>}
          {canManage && <div className={`${changed ? 'sticky bottom-0 shadow-[0_-4px_12px_rgba(0,0,0,0.06)]' : ''} -mx-6 flex flex-wrap items-center justify-end gap-3 border-t bg-background px-6 py-3`}>{changed && <p className="mr-auto text-sm font-medium">You have unsaved changes</p>}<Button type="button" variant="ghost" disabled={!changed} onClick={() => { setDraft(structuredClone(data.settings)); setInvalid(''); }}>Discard changes</Button><Button disabled={!changed}>Save AI settings</Button></div>}
        </fieldset>
      </form>
    </>}
    {saving && draft && <ReasonDialog title="Save AI settings" description="The new settings apply to the next AI request in every organization." action="Save settings" onClose={() => setSaving(false)} onConfirm={async reason => {
      try { const response = await api.request('platform/ai', { method: 'PUT', data: { settings: { ...draft, fallback_order: fallbacks(draft) }, reason } }); show(response.data); notify.success('AI settings saved.'); }
      catch (cause) { if (isAuthorizationChange(cause)) onAuthorizationChanged(); throw cause; }
    }} />}
  </CardContent></Card>;
}
