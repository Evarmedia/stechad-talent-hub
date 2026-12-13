import { useEffect, useId, useRef, useState } from 'react';
import { Badge } from '@stechad/ui/badge';
import { Input } from '@stechad/ui/input';
import { Label } from '@stechad/ui/label';
import { Search } from 'lucide-react';
import { getErrorMessage } from '@stechad/platform-client/errors';
import { isAuthorizationChange } from './authorizationChange';
import { findOrganizations, type OrganizationOption } from './organizations';
export type { OrganizationOption } from './organizations';

export const OrganizationStatus = ({ status }: { status: string }) => status === 'active' ? null
  : <Badge variant="outline" className={`capitalize ${status === 'suspended' ? 'border-red-200 bg-red-50 text-red-800' : 'text-muted-foreground'}`}>{status}</Badge>;

type Props = { id: string; value: OrganizationOption | null; onChange: (organization: OrganizationOption | null) => void; onAuthorizationChanged: () => void; label?: string; disabled?: boolean; invalid?: boolean };
export default function OrganizationPicker({ id, value, onChange, onAuthorizationChanged, label = 'Organization', disabled, invalid }: Props) {
  const [text, setText] = useState(''), [open, setOpen] = useState(false), [options, setOptions] = useState<OrganizationOption[]>([]);
  const [active, setActive] = useState(-1), [loading, setLoading] = useState(false), [error, setError] = useState('');
  const listId = useId(), sequence = useRef(0), input = useRef<HTMLInputElement>(null), focusInput = useRef(false);
  useEffect(() => {
    if (!open) return;
    const request = ++sequence.current; setLoading(true); setError('');
    const timer = window.setTimeout(() => {
      void findOrganizations(text).then(rows => { if (request === sequence.current) { setOptions(rows); setActive(rows.length ? 0 : -1); } })
        .catch(cause => { if (request !== sequence.current) return; if (isAuthorizationChange(cause)) onAuthorizationChanged(); else setError(getErrorMessage(cause)); setOptions([]); })
        .finally(() => { if (request === sequence.current) setLoading(false); });
    }, text ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [text, open, onAuthorizationChanged]);
  useEffect(() => { if (!value && focusInput.current) { focusInput.current = false; input.current?.focus(); } }, [value]);
  const pick = (organization: OrganizationOption) => { onChange(organization); setOpen(false); setText(''); };

  if (value) return <div className="space-y-2"><p id={`${id}-label`} className="text-sm font-medium leading-none">{label}</p>
    <div className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 rounded-md border bg-muted/30 px-3 py-2" aria-labelledby={`${id}-label`} role="group">
      <span className="font-medium">{value.name}</span><span className="text-sm text-muted-foreground">{value.slug}</span><OrganizationStatus status={value.status} />
      <button type="button" disabled={disabled} className="ml-auto min-h-9 border-0 bg-transparent px-2 text-sm font-medium text-primary underline-offset-4 shadow-none hover:underline disabled:opacity-50" onClick={() => { focusInput.current = true; onChange(null); }}>Change<span className="sr-only"> organization</span></button>
    </div></div>;

  const activeId = active >= 0 && options[active] ? `${listId}-${options[active].organization_id}` : undefined;
  return <div className="relative space-y-2">
    <Label htmlFor={id}>{label}</Label>
    <div className="relative"><Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input ref={input} id={id} role="combobox" autoComplete="off" placeholder="Search by name or slug" className="pl-9" value={text} disabled={disabled} aria-invalid={invalid}
        aria-expanded={open} aria-controls={listId} aria-autocomplete="list" aria-activedescendant={open ? activeId : undefined}
        onFocus={() => setOpen(true)} onChange={event => { setText(event.target.value); setOpen(true); }}
        onBlur={() => window.setTimeout(() => setOpen(false), 120)}
        onKeyDown={event => {
          if (event.key === 'ArrowDown') { event.preventDefault(); if (!open) setOpen(true); else setActive(index => Math.min(options.length - 1, index + 1)); }
          else if (event.key === 'ArrowUp') { event.preventDefault(); setActive(index => Math.max(0, index - 1)); }
          else if (event.key === 'Enter') { event.preventDefault(); if (open && options[active]) pick(options[active]); }
          else if (event.key === 'Escape') setOpen(false);
        }} /></div>
    {open && <div className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-md border bg-popover shadow-lg">
      {!text && !loading && options.length > 0 && <p className="border-b px-3 py-2 text-xs text-muted-foreground">Newest organizations</p>}
      <ul id={listId} role="listbox" aria-label={label} className="max-h-72 overflow-y-auto py-1">
        {options.map((option, index) => <li key={option.organization_id} id={`${listId}-${option.organization_id}`} role="option" aria-selected={index === active}
          className={`flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2 text-sm ${index === active ? 'bg-muted' : ''}`}
          onMouseEnter={() => setActive(index)} onMouseDown={event => { event.preventDefault(); pick(option); }}>
          <span className="min-w-0 flex-1"><span className="block truncate font-medium">{option.name}</span><span className="block truncate text-xs text-muted-foreground">{option.slug}</span></span>
          <OrganizationStatus status={option.status} />
        </li>)}
      </ul>
      {loading && <p role="status" className="px-3 py-2 text-sm text-muted-foreground">Searching…</p>}
      {!loading && error && <p role="alert" className="px-3 py-2 text-sm text-destructive">{error}</p>}
      {!loading && !error && !options.length && <p className="px-3 py-2 text-sm text-muted-foreground">{text ? `No organization matches "${text.trim()}".` : 'No organizations yet.'}</p>}
    </div>}
  </div>;
}
