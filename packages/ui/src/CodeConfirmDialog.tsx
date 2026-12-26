import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Button } from './components/button';
import { Input } from './components/input';
import { Label } from './components/label';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from './components/alert-dialog';
import { getErrorMessage } from '@stechad/platform-client/errors';

const RESEND_SECONDS = 60;
const time = (value: string) => new Date(value).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
const retryAt = (cause: unknown) => {
  const value = (cause as { code?: string; retry_at?: string } | null);
  // The email failed, but the server counts the code as sent, so it refuses another one for a minute.
  if (value?.code === 'EMAIL_UNAVAILABLE') return Date.now() + RESEND_SECONDS * 1000;
  return value?.code === 'CONFIRMATION_CODE_RECENT' && value.retry_at ? Date.parse(value.retry_at) : NaN;
};

// The second step of an irreversible action: the six-digit confirmation code STECHAD emailed. The
// action stays disabled until six digits are in; the dialog waits for the server and keeps errors
// inline, clearing a wrong code so the next try starts clean. `children` follows the error, for a way out of it. A new code can be sent once a minute;
// when the server says when (`retry_at`), the countdown follows it. `expiresAt` is the server's
// expiry of the current code; `returnFocus` is where focus goes on close (the button that started it).
export default function CodeConfirmDialog({ title, description, action, busyAction, resendAt: initialResendAt, expiresAt, returnFocus, children, onConfirm, onResend, onClose, variant = 'destructive' }: {
  title: string; description: string; action: string; busyAction?: string; resendAt?: number; expiresAt?: string;
  returnFocus?: RefObject<HTMLElement | null>; children?: ReactNode;
  onConfirm: (code: string) => Promise<void>; onResend: () => Promise<void>; onClose: () => void;
  variant?: 'default' | 'destructive';
}) {
  const id = useId(), inputId = `${id}-code`, errorId = `${id}-error`, hintId = `${id}-hint`;
  const trigger = useRef(document.activeElement as HTMLElement | null);
  const input = useRef<HTMLInputElement>(null);
  const [code, setCode] = useState(''), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false), [resending, setResending] = useState(false);
  const [resendAt, setResendAt] = useState(() => initialResendAt ?? Date.now() + RESEND_SECONDS * 1000);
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
    catch (cause) {
      setError(getErrorMessage(cause));
      // Payroll refuses before the code is checked, so the same code still works.
      if (!(cause as { code?: string } | null)?.code?.startsWith('PAYROLL_')) setCode('');
      setTimeout(() => input.current?.focus());
    }
    finally { setBusy(false); }
  };
  const resend = async () => {
    if (resending || wait) return;
    setResending(true); setError(''); setNotice('');
    try { await onResend(); setCode(''); setResendAt(Date.now() + RESEND_SECONDS * 1000); setNow(Date.now()); setNotice('We sent a new code. Earlier codes no longer work.'); input.current?.focus(); }
    catch (cause) {
      setError(getErrorMessage(cause));
      const at = retryAt(cause);
      if (at) { setResendAt(at); setNow(Date.now()); }
    }
    finally { setResending(false); }
  };
  return <AlertDialog open onOpenChange={open => { if (!open && !busy) onClose(); }}>
    <AlertDialogContent onOpenAutoFocus={event => { event.preventDefault(); input.current?.focus(); }} onCloseAutoFocus={event => { event.preventDefault(); const target = returnFocus?.current?.isConnected ? returnFocus.current : trigger.current; if (target?.isConnected) target.focus(); else document.querySelector<HTMLElement>('h1')?.focus(); }} className="max-h-[85dvh] w-[calc(100%-2rem)] overflow-y-auto">
      <form noValidate onSubmit={event => void submit(event)} className="space-y-4">
        <AlertDialogHeader><AlertDialogTitle>{title}</AlertDialogTitle><AlertDialogDescription>{description}</AlertDialogDescription></AlertDialogHeader>
        <div className="space-y-2">
          <Label htmlFor={inputId}>Confirmation code</Label>
          <Input ref={input} id={inputId} value={code} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000"
            className="max-w-40 font-mono text-lg tracking-[0.3em]" disabled={busy}
            onChange={event => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
            aria-invalid={!!error} aria-describedby={[hintId, error ? errorId : ''].filter(Boolean).join(' ')} />
          <p id={hintId} className="text-xs text-text-muted">{expiresAt ? `Six digits. The code expires at ${time(expiresAt)} and allows five tries.` : 'Six digits. The code expires 10 minutes after it was sent and allows five tries.'}</p>
        </div>
        {error && <p id={errorId} role="alert" className="text-sm text-destructive">{error}</p>}
        {children}
        {notice && <p role="status" className="text-sm">{notice}</p>}
        <div className="text-sm">
          <Button type="button" variant="link" className="h-auto p-0" disabled={busy || resending || wait > 0} onClick={() => void resend()}>
            {resending ? 'Sending…' : wait ? `Send a new code in ${wait}s` : 'Send a new code'}
          </Button>
        </div>
        <AlertDialogFooter><AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel><Button variant={variant} className="h-auto min-h-10 whitespace-normal" disabled={busy || !complete} aria-busy={busy}>{busy ? busyAction || 'Working…' : action}</Button></AlertDialogFooter>
      </form>
    </AlertDialogContent>
  </AlertDialog>;
}
