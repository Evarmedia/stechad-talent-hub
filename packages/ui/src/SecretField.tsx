import { Label } from './components/label';
import PasswordInput from './PasswordInput';
export default function SecretField({ id, label, value, onChange, readOnly = false, autoComplete = 'off', disabled = false }: { id: string; label: string; value: string; onChange?: (value: string) => void; readOnly?: boolean; autoComplete?: string; disabled?: boolean }) {
  return <div className="space-y-2"><Label htmlFor={id}>{label}</Label><PasswordInput id={id} revealLabel={label.toLowerCase()} value={value} onChange={event => onChange?.(event.target.value)} readOnly={readOnly} autoComplete={autoComplete} disabled={disabled} /></div>;
}
