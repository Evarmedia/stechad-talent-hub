import { useEffect, useId, useRef, useState } from 'react';
import { Button } from './components/button';
import { Input } from './components/input';
import { Label } from './components/label';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from './components/alert-dialog';
import { getErrorMessage } from '@stechad/platform-client/errors';

const RESEND_SECONDS = 60;

// The second step of an irreversible action: the six-digit confirmation code STECHAD emailed. The
// action stays disabled until six digits are in; the dialog waits for the server and keeps errors
// inline, clearing a wrong code so the next try starts clean. A new code can be sent once a minute.
export default function CodeConfirmDialog({ title, description, action, busyAction, sentAt, onConfirm, onResend, onClose }: {
  title: string; description: string; action: string; busyAction?: string; sentAt?: number;
  onConfirm: (code: string) => Promise<void>; onResend: () => Promise<void>; onClose: () => void;
}) {
  const id = useId(), inputId = `${id}-code`, errorId = `${id}-error`, hintId = `${id}-hint`;
  const trigger = useRef(document.activeElement as HTMLElement | null);
  const input = useRef<HTMLInputElement>(null);
  const [code, setCode] = useState(''), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false), [resending, setResending] = useState(false);
  const [resendAt, setResendAt] = useState(() => (sentAt ?? Date.now()) + RESEND_SECONDS * 1000);
  const [now, setNow] = useState(() => Date.now());
  const wait = Math.max(0, Math.ceil((resendAt - now) / 1000));
  useEffect(() => {
    if (!wait) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [wait]);
  const complete = code.length === 6;
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); if (busy || !complete) return;
    setBusy(true); setError(''); setNotice('');
    try { await onConfirm(code); onClose(); }
    catch (cause) { setError(getErrorMessage(cause)); setCode(''); setTimeout(() => input.current?.focus()); }
    finally { setBusy(false); }
  };
  const resend = async () => {
    if (resending || wait) return;
    setResending(true); setError(''); setNotice('');
    try { await onResend(); setCode(''); setResendAt(Date.now() + RESEND_SECONDS * 1000); setNow(Date.now()); setNotice('We sent a new code. Earlier codes no longer work.'); input.current?.focus(); }
    catch (cause) { setError(getErrorMessage(cause)); }
    finally { setResending(false); }
  };
  return <AlertDialog open onOpenChange={open => { if (!open && !busy) onClose(); }}>
    <AlertDialogContent onOpenAutoFocus={event => { event.preventDefault(); input.current?.focus(); }} onCloseAutoFocus={event => { event.preventDefault(); if (trigger.current?.isConnected) trigger.current.focus(); else document.querySelector<HTMLElement>('h1')?.focus(); }} className="max-h-[85dvh] w-[calc(100%-2rem)] overflow-y-auto">
      <form noValidate onSubmit={event => void submit(event)} className="space-y-4">
        <AlertDialogHeader><AlertDialogTitle>{title}</AlertDialogTitle><AlertDialogDescription>{description}</AlertDialogDescription></AlertDialogHeader>
        <div className="space-y-2">
          <Label htmlFor={inputId}>Confirmation code</Label>
          <Input ref={input} id={inputId} value={code} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000"
            className="max-w-40 font-mono text-lg tracking-[0.3em]" disabled={busy}
            onChange={event => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
            aria-invalid={!!error} aria-describedby={[hintId, error ? errorId : ''].filter(Boolean).join(' ')} />
          <p id={hintId} className="text-xs text-text-muted">Six digits. The code expires 10 minutes after it was sent and allows five tries.</p>
        </div>
        {error && <p id={errorId} role="alert" className="text-sm text-destructive">{error}</p>}
        {notice && <p role="status" className="text-sm">{notice}</p>}
        <div className="text-sm">
          <Button type="button" variant="link" className="h-auto p-0" disabled={busy || resending || wait > 0} onClick={() => void resend()}>
            {resending ? 'Sending…' : wait ? `Send a new code in ${wait}s` : 'Send a new code'}
          </Button>
        </div>
        <AlertDialogFooter><AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel><Button variant="destructive" disabled={busy || !complete} aria-busy={busy}>{busy ? busyAction || 'Working…' : action}</Button></AlertDialogFooter>
      </form>
    </AlertDialogContent>
  </AlertDialog>;
}
