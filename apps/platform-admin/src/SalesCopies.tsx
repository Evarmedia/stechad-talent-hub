import { useState } from 'react';
import { Mail } from 'lucide-react';
import ReasonDialog from '@stechad/ui/ReasonDialog';
import { Button } from '@stechad/ui/button';
import { Label } from '@stechad/ui/label';
import { notify } from '@stechad/ui/sonner';
import api from '@stechad/platform-client/apiService';
import { isAuthorizationChange } from './authorizationChange';
import { usePlatformData } from './usePlatformData';

type Settings = { main_address: string | null; copy_to: string[]; max: number; updated_at: string | null };
const NONE = {};

// Who is emailed about a new request: the main address is set on the server, the copies here.
export default function SalesCopies({ onAuthorizationChanged }: { onAuthorizationChanged: () => void }) {
  const { data, error, reload } = usePlatformData<Settings>('platform/sales/settings', NONE, onAuthorizationChanged);
  const [text, setText] = useState<string | null>(null), [readAt, setReadAt] = useState<string | null>(null);
  if (error && text === null) return <div role="alert" className="text-sm text-destructive"><p>{error}</p><Button variant="outline" size="sm" className="mt-2" onClick={reload}>Retry</Button></div>;
  if (!data) return null;
  const { main_address: main, copy_to: copies, max } = data;
  const save = async (reason: string) => {
    try { await api.request('/platform/sales/settings', { method: 'PUT', data: { copy_to: (text || '').split(/[\s,;]+/).filter(Boolean), updated_at: readAt, reason } }); notify.success('Email copies saved.'); reload(); }
    catch (cause) { if (isAuthorizationChange(cause)) onAuthorizationChanged(); else reload(); throw cause; }
  };
  return <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3 text-sm">
    <p className="flex min-w-0 flex-1 basis-64 gap-2"><Mail className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden /><span className="min-w-0 break-words">
      {main ? <>New requests are emailed to <span className="font-medium">{main}</span>{copies.length ? <>, with a copy to {copies.join(', ')}</> : ''}.</>
        : copies.length ? <>New requests are emailed to {copies.join(', ')}. No main sales address is set on the server.</> : 'Nobody is emailed about new requests: no main sales address is set on the server. Add an address here to receive them.'}</span></p>
    <Button variant="outline" size="sm" onClick={() => { setText(copies.join('\n')); setReadAt(data.updated_at); }}>{copies.length ? 'Change copies' : 'Add copies'}</Button>
    {text !== null && <ReasonDialog title="Copy new request emails" action="Save copies" variant="default" onClose={() => setText(null)} onConfirm={save}
      description="These people get a copy of every new demo or sales request, with the sender's name, email and phone number. The thank-you email to the sender is never copied.">
      <div className="space-y-2"><Label htmlFor="copy-to">Email addresses</Label>
        <textarea id="copy-to" rows={5} autoCapitalize="none" spellCheck={false} aria-describedby="copy-to-help" className="block w-full rounded-md border bg-background px-3 py-2 text-sm" value={text} onChange={event => setText(event.target.value)} />
        <p id="copy-to-help" className="text-xs text-muted-foreground">One address on each line, up to {max}. Leave it empty to stop copying.</p></div>
    </ReasonDialog>}
  </div>;
}
