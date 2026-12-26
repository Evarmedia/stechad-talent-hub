// Which provider keys took the payment. Test keys work only outside production.
export type PaymentMode = 'test' | 'live';
export type Feature = { enabled: boolean; included_units: number | null; hard_limit: number | null; unit_amount_minor: number };
export type Plan = { plan_id: string; product_key: string; plan_key: string; version: number; name: string; currency: string; base_amount_minor: number; seat_amount_minor: number; included_seats: number; max_seats: number | null; trial_days: number; grace_days: number; features: Record<string, Feature>; visibility: string; available: boolean; in_use?: boolean; moving_here?: number };
export type Subscription = { subscription_id: string; product_key: string; plan: Plan; status: string; stored_status: string; can_access: boolean; seat_quantity: number | null; seats_used: number; period_start: string; period_end: string; trial_end: string | null; trial_used: boolean; grace_end: string | null; auto_renew: boolean; has_payment_method: boolean; payment_mode?: PaymentMode | null; cancel_at_period_end: boolean; pending_plan: Plan | null; pending_seat_quantity: number | null; pending_effective_at?: string | null; plan_move?: boolean; usage: { period_start: string; period_end: string; quantities: Record<string, number> } };
export type Line = { kind: string; description: string; quantity: number; unit_amount_minor: number; amount_minor: number };
export type Invoice = { invoice_id: string; product_key: string; purpose: string; status: string; amount_minor: number; currency: string; period_start: string; period_end: string; lines: Line[]; plan_snapshot: Plan; paid_at: string | null; mode?: PaymentMode | null };
export type Payment = { payment_id: string; invoice_id: string; reference: string; status: string; provider_key: string; mode?: PaymentMode | null; automatic: boolean; checkout_url?: string | null; error_code?: string | null };
export type BillingSummary = { subscriptions: Subscription[]; plans: Plan[]; providers: { provider_key: string; name: string; mode: string; automatic_renewal_available: boolean }[]; account: { email: string; trial_used?: boolean }; invoices: Invoice[]; history: { history_id: string; product_key: string; action: string; created_at: string }[]; payments: Payment[] };
export type Quote = { plan: Plan; seats: number; amount_minor: number; currency: string; lines: Line[]; effective_at: string | null; trial_available: boolean; paid_until?: string | null };
// Every HR plan feature, in the server's order. The plan editor sends all of them, because the server saves a missing one as off.
export const featureNames: Record<string, string> = { 'hr.core': 'Core HR', 'hr.projects': 'HR projects', 'hr.recruitment': 'Recruitment', 'hr.performance': 'Performance', 'hr.analytics': 'Analytics', 'hr.chat': 'Chat', 'hr.talent_page': 'Talent page', 'hr.ai': 'AI features', 'hr.payroll': 'Payroll' };
// Trial countdown: whole days left, rounded up; on its last calendar day it names the end time.
export const trialLeft = (end: string, now = new Date()) => {
  const until = new Date(end), remaining = +until - +now;
  if (remaining <= 0) return { label: 'Trial ended', days: 0, urgent: true };
  const days = Math.ceil(remaining / 86400000);
  const label = until.toDateString() === now.toDateString() ? `Ends today at ${until.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}` : `${days} ${days === 1 ? 'day' : 'days'} left`;
  return { label, days, urgent: days <= 3 };
};
export const money = (minor: number, currency = 'NGN') => new Intl.NumberFormat('en-NG', { style: 'currency', currency }).format(minor / 100);
// Named month: numeric dates such as 12/11/2026 read differently across locales.
export const date = (value: string) => new Date(value).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
// Plan keys follow the backend rule /^[a-z][a-z0-9_]{0,63}$/; an empty result means the name has no usable letters.
export const planKeyFor = (name: string) => {
  const key = name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  return (key && !/^[a-z]/.test(key) ? `plan_${key}` : key).slice(0, 64).replace(/_+$/, '');
};
