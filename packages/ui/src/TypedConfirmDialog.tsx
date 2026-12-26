import { useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Button } from './components/button';
import { Input } from './components/input';
import { Label } from './components/label';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from './components/alert-dialog';
import { getErrorMessage } from '@stechad/platform-client/errors';

const normalize = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase();

// A danger-zone confirmation, GitHub style: the action stays disabled until the person types the
// phrase (case and spacing forgiven). Cancel has the initial focus; the dialog waits for the server
// and keeps an error inline. `consequences` lists what happens, in plain words. `onConfirm` gets
// what the person typed, for the server to check too. `children` follows the error, for a way out of it; `returnFocus`
// is where focus goes on close when that is not the button that opened the dialog.
export default function TypedConfirmDialog({ title, description, consequences, phrase, action, busyAction, children, returnFocus, onConfirm, onClose }: {
  title: string; description: string; consequences: string[]; phrase: string; action: string; busyAction?: string;
  children?: ReactNode; returnFocus?: RefObject<HTMLElement | null>;
  onConfirm: (typed: string) => Promise<void>; onClose: () => void;
}) {
  const id = useId(), inputId = `${id}-confirmation`, errorId = `${id}-error`;
  const trigger = useRef(document.activeElement as HTMLElement | null);
  const [typed, setTyped] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const matches = normalize(typed) === normalize(phrase);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); if (busy || !matches) return;
    setBusy(true); setError('');
    try { await onConfirm(typed.trim()); onClose(); }
    catch (cause) { setError(getErrorMessage(cause)); }
    finally { setBusy(false); }
  };
  return <AlertDialog open onOpenChange={open => { if (!open && !busy) onClose(); }}>
    <AlertDialogContent onCloseAutoFocus={event => { event.preventDefault(); const target = returnFocus?.current?.isConnected ? returnFocus.current : trigger.current; if (target?.isConnected) target.focus(); else document.querySelector<HTMLElement>('h1')?.focus(); }} className="max-h-[85dvh] w-[calc(100%-2rem)] overflow-y-auto">
      <form noValidate onSubmit={event => void submit(event)} className="space-y-4">
        <AlertDialogHeader><AlertDialogTitle>{title}</AlertDialogTitle><AlertDialogDescription>{description}</AlertDialogDescription></AlertDialogHeader>
        <ul className="list-disc space-y-1 pl-5 text-sm">{consequences.map(line => <li key={line}>{line}</li>)}</ul>
        <div className="space-y-2">
          <Label htmlFor={inputId}>To confirm, type <span className="select-all rounded bg-muted px-1 font-mono font-semibold">{phrase}</span></Label>
          <Input id={inputId} value={typed} autoComplete="off" autoCapitalize="off" spellCheck={false} onChange={event => setTyped(event.target.value)} disabled={busy} aria-invalid={!!error} aria-describedby={error ? errorId : undefined} />
        </div>
        {error && <p id={errorId} role="alert" className="text-sm text-destructive">{error}</p>}
        {children}
        <AlertDialogFooter><AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel><Button variant="destructive" disabled={busy || !matches} aria-busy={busy}>{busy ? busyAction || 'Working…' : action}</Button></AlertDialogFooter>
      </form>
    </AlertDialogContent>
  </AlertDialog>;
}
