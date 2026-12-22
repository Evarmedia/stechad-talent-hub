import { useRef, useState } from 'react';
import { Copy, Sparkles } from 'lucide-react';
import { Button } from '@stechad/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@stechad/ui/dialog';
import api from '@stechad/platform-client/apiService';
import { getErrorMessage } from '@stechad/platform-client/errors';
import { notify } from '@stechad/ui/sonner';
import { isAuthorizationChange } from './authorizationChange';

type Triage = { summary: string; fit: 'strong' | 'possible' | 'weak'; fit_reason: string; reply: string };
const fits = { strong: ['Strong fit', 'bg-emerald-100 text-emerald-800'], possible: ['Possible fit', 'bg-amber-100 text-amber-800'], weak: ['Weak fit', 'bg-muted text-muted-foreground'] } as const;

// "Triage with AI" on a demo request: a summary, the fit and a reply to copy. One AI request per run; nothing is saved.
export default function DemoTriage({ requestId, company, onAuthorizationChanged }: { requestId: string; company: string; onAuthorizationChanged: () => void }) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(''), [result, setResult] = useState<Triage | null>(null);
  const sequence = useRef(0);
  const run = async () => {
    const request = ++sequence.current;
    setOpen(true); setBusy(true); setError(''); setResult(null);
    try { const response = await api.post(`platform/sales/requests/${requestId}/ai/triage`, {}); if (request === sequence.current) setResult(response.data); }
    catch (cause) { if (request !== sequence.current) return; if (isAuthorizationChange(cause)) { setOpen(false); onAuthorizationChanged(); } else setError(getErrorMessage(cause)); }
    finally { if (request === sequence.current) setBusy(false); }
  };
  const close = () => { sequence.current += 1; setOpen(false); setBusy(false); };
  const copy = async () => {
    try { await navigator.clipboard.writeText(result!.reply); notify.success('Reply copied.'); }
    catch { notify.error('Could not copy. Select the reply and copy it instead.'); }
  };
  const [fitLabel, fitClass] = result ? fits[result.fit] : ['', ''];
  return <>
    <Button type="button" size="sm" variant="outline" onClick={() => void run()}><Sparkles aria-hidden="true" className="size-4" />Triage with AI</Button>
    <Dialog open={open} onOpenChange={next => { if (!next) close(); }}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>Triage: {company}</DialogTitle>
          <DialogDescription>AI can get things wrong. Check before you reply. Only the company, team size, country, product and message were sent; nothing is saved.</DialogDescription></DialogHeader>
        {busy && <p role="status">Reading the request…</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {result && <div className="space-y-4">
          <div className="space-y-1"><span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${fitClass}`}>{fitLabel}</span><p className="text-sm text-muted-foreground">{result.fit_reason}</p></div>
          <div className="space-y-1"><h3 className="text-sm font-medium">Summary</h3><p className="text-sm">{result.summary}</p></div>
          <div className="space-y-1"><h3 className="text-sm font-medium">Suggested reply</h3><p data-testid="triage-reply" className="whitespace-pre-wrap break-words rounded-md bg-muted/50 p-3 text-sm">{result.reply}</p></div>
        </div>}
        <DialogFooter className="gap-2">
          <Button type="button" variant="ghost" onClick={close}>Close</Button>
          <Button type="button" variant="outline" disabled={busy} onClick={() => void run()}>Try again</Button>
          <Button type="button" disabled={busy || !result} onClick={() => void copy()}><Copy aria-hidden="true" className="size-4" />Copy reply</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}
