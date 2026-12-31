import { useEffect, useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import { Button } from '@stechad/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@stechad/ui/card';
import api from '@stechad/platform-client/apiService';
import { getErrorMessage } from '@stechad/platform-client/errors';
import SecretField from '@stechad/ui/SecretField';
import QrCode from './QrCode';
import type { PlatformIdentity } from './PlatformApp';
export default function MfaPanel({ identity, onVerified, replacement = false, reason = '', onCancel }: { identity: PlatformIdentity; onVerified: () => void; replacement?: boolean; reason?: string; onCancel?: () => void }) {
  const [pending, setPending] = useState<{ secret: string; otpauth_url: string; expires_at: string } | null>(null);
  const [expired, setExpired] = useState(false);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [code, setCode] = useState('');
  const [recovery, setRecovery] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => { setPending(null); setExpired(true); }, Math.max(0, new Date(pending.expires_at).getTime() - Date.now()));
    return () => clearTimeout(timer);
  }, [pending]);
  const enroll = async () => {
    if (busy) return;
    setBusy(true); setError('');
    try { setPending((await api.post('platform/mfa/enroll', replacement ? { replace: true, reason } : {})).data); setExpired(false); }
    catch (cause) { setError(getErrorMessage(cause)); }
    finally { setBusy(false); }
  };
  const verify = async (event: React.FormEvent) => {
    event.preventDefault(); if (busy) return;
    setError('');
    if (!code.trim()) { setError('Enter your authenticator code or recovery code.'); document.getElementById('mfa-code')?.focus(); return; }
    setBusy(true);
    try {
      const response = await api.post(`platform/mfa/${pending ? 'confirm' : 'verify'}`, pending || !recovery ? { code: code.trim() } : { recovery_code: code.trim() });
      setCode(''); setPending(null);
      if (response.data.recovery_codes) setRecoveryCodes(response.data.recovery_codes);
      else onVerified();
    } catch (cause) { setError(getErrorMessage(cause)); }
    finally { setBusy(false); }
  };
  const setup = replacement || !identity.mfa.enrolled;
  // Built in memory and handed straight to the browser's download; nothing is stored or sent.
  const downloadRecoveryCodes = () => {
    const text = ['STECHAD platform administration recovery codes', `Account: ${identity.user.email}`, `Created: ${new Date().toLocaleString()}`, 'Each code works once. Keep this file somewhere safe and private.', '', ...recoveryCodes, ''].join('\n');
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = 'stechad-platform-recovery-codes.txt';
    document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
  };
  return <Card className="mx-auto max-w-xl"><CardHeader><CardTitle>{recoveryCodes.length ? 'Save recovery codes' : setup ? 'Set up platform MFA' : 'Verify platform access'}</CardTitle></CardHeader><CardContent className="space-y-4">
    <p className="text-sm text-muted-foreground">{recoveryCodes.length ? 'Keep these one-use codes somewhere safe. They are shown only now.' : 'Use an authenticator app to protect internal administration. Verification lasts 30 minutes for this signed-in session.'}</p>
    <div role="note" className="flex items-start gap-2 rounded-lg border border-amber-600/40 bg-amber-50 p-4 text-sm"><TriangleAlert aria-hidden="true" size={16} className="mt-0.5 shrink-0 text-amber-700" /><div className="space-y-1"><p className="font-semibold">Lost access can't be recovered</p><p>If you lose both your authenticator and your recovery codes, your platform access can't be restored. Nobody can reset it, not even another super admin.</p><p>If you lose only one, sign in with the other and choose Replace authenticator straight away.</p></div></div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {expired && <p role="alert">Setup expired. Start a new setup.</p>}
    {recoveryCodes.length > 0 ? <><SecretField id="recovery-codes" label="Recovery codes" value={recoveryCodes.join('  ')} readOnly /><div className="flex flex-wrap gap-3"><Button type="button" variant="outline" onClick={downloadRecoveryCodes}>Download as .txt</Button><Button onClick={() => { setRecoveryCodes([]); onVerified(); }}>I have saved my recovery codes</Button></div></> : <>
      {setup && !pending && <><p className="text-sm">Scan the QR code with your authenticator app, then enter its six-digit code. First setup requires a sign-in within the last 10 minutes.</p><Button disabled={busy} onClick={() => void enroll()}>Set up authenticator</Button></>}
      {pending && <>{pending.otpauth_url && <><QrCode value={pending.otpauth_url} label="QR code for your authenticator app" /><p className="text-sm">Can't scan it? Show the setup key and enter it in your authenticator instead.</p></>}<SecretField id="mfa-secret" label="Authenticator setup key" value={pending.secret} readOnly /><p className="text-sm">Setup expires at {new Date(pending.expires_at).toLocaleTimeString()}. Do not share this QR code or key.</p></>}
      {(pending || !setup) && <form noValidate onSubmit={event => void verify(event)} className="space-y-4"><SecretField id="mfa-code" label={recovery && !pending ? 'Recovery code' : 'Authenticator code'} value={code} onChange={setCode} autoComplete="one-time-code" disabled={busy} /><Button disabled={busy} aria-busy={busy}>{pending ? 'Confirm authenticator' : recovery ? 'Use recovery code' : 'Verify authenticator'}</Button>{!pending && <Button type="button" variant="ghost" disabled={busy} onClick={() => { setRecovery(!recovery); setCode(''); setError(''); }}>{recovery ? 'Use authenticator instead' : 'Use a recovery code instead'}</Button>}</form>}
      {onCancel && <Button variant="ghost" disabled={busy} onClick={onCancel}>Cancel replacement</Button>}
    </>}
  </CardContent></Card>;
}
