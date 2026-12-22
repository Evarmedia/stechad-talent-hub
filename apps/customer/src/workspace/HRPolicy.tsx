import { useId, useState } from 'react';
import { Button } from '@stechad/ui/button';
import { Textarea } from '@stechad/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@stechad/ui/tabs';
import { notify } from '@stechad/ui/sonner';
import api from '@stechad/platform-client/apiService';
import { getErrorMessage } from '@stechad/platform-client/errors';
import { Markdown } from './markdown';

export const HR_POLICY_MAX = 20000;

// The organization's HR policy (8f): every member reads it; owners and admins write it as markdown with a
// Preview tab. The Assistant answers policy questions from it. Shown whether AI is on or off.
export default function HRPolicy({ base, canManage, policy, onSaved }: { base: string; canManage: boolean; policy: string; onSaved: (policy: string) => void }) {
  const [text, setText] = useState(policy), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const hint = useId();
  const over = text.length > HR_POLICY_MAX;
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); if (busy || over) return;
    setBusy(true); setError('');
    try {
      const response = await api.request(`${base}/hr-policy`, { method: 'PUT', data: { hr_policy: text } });
      const saved = (response.data.organization.settings?.hr_policy as string | undefined) || '';
      setText(saved); onSaved(saved); notify.success(saved ? 'HR policy saved.' : 'HR policy removed.');
    } catch (cause) { setError(getErrorMessage(cause)); }
    finally { setBusy(false); }
  };
  const preview = (body: string) => body.trim()
    ? <div role="region" aria-label="HR policy" className="max-w-3xl rounded-md border bg-white px-5 pb-5 pt-2 text-sm leading-6"><Markdown text={body} /></div>
    : <p className="text-sm text-text-muted">{canManage ? 'Nothing to preview yet. Write the policy in the Write tab.' : 'Your organization has not added an HR policy yet. Ask an organization owner or administrator.'}</p>;

  return <section className="workspace-section">
    <h2>HR policy</h2>
    <p className="mb-4 max-w-prose text-sm text-text-muted">Your organization's own rules: leave, sick days, working hours, expenses. Everyone in the organization can read it, and the Assistant answers questions from it.</p>
    {!canManage ? preview(policy) : <form noValidate onSubmit={event => void save(event)} className="max-w-3xl space-y-3">
      <Tabs defaultValue="write">
        <TabsList><TabsTrigger value="write">Write</TabsTrigger><TabsTrigger value="preview">Preview</TabsTrigger></TabsList>
        <TabsContent value="write" className="space-y-2">
          <label htmlFor="hr-policy" className="text-sm font-medium">Policy text</label>
          <Textarea id="hr-policy" aria-describedby={hint} aria-invalid={over} value={text} disabled={busy} rows={16} className="font-mono text-sm" onChange={event => setText(event.target.value)} />
          <p id={hint} className={`text-xs ${over ? 'text-destructive' : 'text-text-muted'}`}>Use # for headings, - for bullets, **bold** and *italic*. {text.length.toLocaleString('en')} of {HR_POLICY_MAX.toLocaleString('en')} characters{over ? '. Shorten the policy to save it.' : '.'}</p>
        </TabsContent>
        <TabsContent value="preview">{preview(text)}</TabsContent>
      </Tabs>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button className="min-h-11" disabled={busy || over || text.trim() === policy.trim()}>{busy ? 'Saving…' : 'Save policy'}</Button>
    </form>}
  </section>;
}
