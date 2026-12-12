import { CheckCircle2 } from 'lucide-react';
import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { brand } from '../content/site';
import { RequestError, postJSON } from '../lib/api';
import { primaryButton } from './styles';

export type Topic = 'demo' | 'sales';
const TEAM_SIZES = ['1-5', '6-25', '26-100', '101-500', '500+'];
type Fields = { full_name: string; email: string; company: string; team_size: string; country: string; phone: string; message: string; website: string };
const empty: Fields = { full_name: '', email: '', company: '', team_size: '', country: '', phone: '', message: '', website: '' };
const inputClass = 'mt-1.5 block h-11 w-full rounded-md border border-border bg-background px-3 text-base text-text-main focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-[invalid=true]:border-destructive';

// Checks the same rules as the server so most mistakes show next to their field before sending.
function check(fields: Fields): Partial<Record<keyof Fields, string>> {
  const errors: Partial<Record<keyof Fields, string>> = {};
  if (!fields.full_name.trim()) errors.full_name = 'Enter your full name';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email.trim())) errors.email = 'Enter a valid work email address';
  if (!fields.company.trim()) errors.company = 'Enter your company name';
  if (!fields.team_size) errors.team_size = 'Choose your team size';
  if (!fields.country.trim()) errors.country = 'Enter your country';
  if (fields.phone.trim() && !/^[+\d][\d\s()-]{5,}$/.test(fields.phone.trim())) errors.phone = 'Enter a valid phone number or leave it empty';
  if (fields.message.length > 2000) errors.message = 'Keep your message under 2,000 characters';
  return errors;
}

function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: ReactNode }) {
  return <div><label htmlFor={id} className="text-sm font-semibold text-text-main">{label}{hint && <span className="ml-1 font-normal text-text-muted">{hint}</span>}</label>{children}{error && <p id={`${id}-error`} className="mt-1.5 text-sm text-destructive">{error}</p>}</div>;
}

export default function DemoForm({ product = 'hr', initialTopic = 'demo', chooseTopic = false }: { product?: string | null; initialTopic?: Topic; chooseTopic?: boolean }) {
  const base = useId();
  const [topic, setTopic] = useState<Topic>(initialTopic);
  const [fields, setFields] = useState<Fields>(empty);
  const [errors, setErrors] = useState<Partial<Record<keyof Fields, string>>>({});
  const [failure, setFailure] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const done = useRef<HTMLHeadingElement>(null);
  const id = (key: string) => `${base}-${key}`;
  const set = (key: keyof Fields) => (event: { target: { value: string } }) => { setFields((current) => ({ ...current, [key]: event.target.value })); setErrors((current) => ({ ...current, [key]: undefined })); };
  const describe = (key: keyof Fields) => ({ 'aria-invalid': Boolean(errors[key]) || undefined, 'aria-describedby': errors[key] ? `${id(key)}-error` : undefined });
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found = check(fields);
    setErrors(found); setFailure('');
    const first = Object.keys(found)[0];
    if (first) { document.getElementById(id(first))?.focus(); return; }
    setState('sending');
    try {
      await postJSON('/public/demo-requests', { topic, product_key: product || null, ...Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, value.trim() || undefined])) });
      setState('sent');
      requestAnimationFrame(() => done.current?.focus());
    } catch (cause) {
      setState('idle');
      setFailure(cause instanceof RequestError && cause.status < 500 ? cause.message : `We couldn’t send your request. Try again, or email ${brand.email}.`);
    }
  };
  if (state === 'sent') return <div className="rounded-xl border border-border bg-background p-8" role="status">
    <CheckCircle2 className="h-10 w-10 text-primary" aria-hidden />
    <h2 ref={done} tabIndex={-1} className="mt-4 font-montserrat text-2xl font-extrabold text-text-main focus:outline-none">Thanks, we have your request.</h2>
    <p className="mt-3 leading-relaxed text-text-muted">Someone from STECHAD will reply to {fields.email.trim()} within one working day{topic === 'demo' ? ' to arrange a time for your demo' : ''}. We also sent you a copy of what you wrote.</p>
  </div>;
  return <form noValidate onSubmit={submit} className="rounded-xl border border-border bg-background p-6 sm:p-8" aria-label={topic === 'demo' ? 'Book a demo' : 'Ask sales a question'}>
    {chooseTopic && <fieldset className="mb-6"><legend className="text-sm font-semibold text-text-main">What do you need?</legend>
      <div className="mt-2 grid grid-cols-2 gap-2">{(['demo', 'sales'] as const).map((value) => <label key={value} className={`m-press flex min-h-11 cursor-pointer items-center justify-center rounded-md border px-3 text-sm font-semibold ${topic === value ? 'border-primary bg-primary/5 text-primary' : 'border-border text-text-main'}`}>
        <input type="radio" name={`${base}-topic`} value={value} checked={topic === value} onChange={() => setTopic(value)} className="sr-only" />{value === 'demo' ? 'Book a demo' : 'Ask sales a question'}</label>)}</div>
    </fieldset>}
    <div className="grid gap-5 sm:grid-cols-2">
      <Field id={id('full_name')} label="Full name" error={errors.full_name}><input id={id('full_name')} className={inputClass} autoComplete="name" value={fields.full_name} onChange={set('full_name')} {...describe('full_name')} /></Field>
      <Field id={id('email')} label="Work email" error={errors.email}><input id={id('email')} type="email" className={inputClass} autoComplete="email" value={fields.email} onChange={set('email')} {...describe('email')} /></Field>
      <Field id={id('company')} label="Company" error={errors.company}><input id={id('company')} className={inputClass} autoComplete="organization" value={fields.company} onChange={set('company')} {...describe('company')} /></Field>
      <Field id={id('team_size')} label="Team size" error={errors.team_size}><select id={id('team_size')} className={inputClass} value={fields.team_size} onChange={set('team_size')} {...describe('team_size')}><option value="">Choose…</option>{TEAM_SIZES.map((size) => <option key={size} value={size}>{size === '500+' ? 'More than 500' : `${size.replace('-', '–')} people`}</option>)}</select></Field>
      <Field id={id('country')} label="Country" error={errors.country}><input id={id('country')} className={inputClass} autoComplete="country-name" value={fields.country} onChange={set('country')} {...describe('country')} /></Field>
      <Field id={id('phone')} label="Phone" hint="(optional)" error={errors.phone}><input id={id('phone')} type="tel" className={inputClass} autoComplete="tel" value={fields.phone} onChange={set('phone')} {...describe('phone')} /></Field>
    </div>
    <div className="mt-5"><Field id={id('message')} label={topic === 'demo' ? 'What would you like to see?' : 'Your question'} hint="(optional)" error={errors.message}><textarea id={id('message')} rows={4} className={`${inputClass} h-auto py-2`} value={fields.message} onChange={set('message')} {...describe('message')} /></Field></div>
    {/* People never see this field; bots that fill it are ignored. */}
    <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden"><label htmlFor={id('website')}>Website</label><input id={id('website')} tabIndex={-1} autoComplete="off" value={fields.website} onChange={set('website')} /></div>
    {failure && <p role="alert" className="mt-5 text-sm text-destructive">{failure}</p>}
    <button type="submit" className={`${primaryButton} mt-6 w-full sm:w-auto`} disabled={state === 'sending'}>{state === 'sending' ? 'Sending…' : topic === 'demo' ? 'Request a demo' : 'Send question'}</button>
    <p className="mt-4 text-xs text-text-muted">We use these details only to reply to this request.</p>
  </form>;
}
