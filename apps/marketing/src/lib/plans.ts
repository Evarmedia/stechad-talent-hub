import { useEffect, useState } from 'react';
import { getJSON } from './api';

// The fields GET /public/billing/plans returns.
export type PlanFeature = { enabled: boolean; included_units: number | null; hard_limit: number | null; unit_amount_minor: number };
export type PublicPlan = {
  plan_id: string; product_key: string; plan_key: string; version: number; name: string; currency: string;
  base_amount_minor: number; seat_amount_minor: number; included_seats: number; max_seats: number | null; trial_days: number;
  features: Record<string, PlanFeature>;
};
export type PlansState = { status: 'loading' } | { status: 'ready'; plans: PublicPlan[] } | { status: 'failed' };

export const isPaid = (plan: PublicPlan) => plan.base_amount_minor > 0 || plan.seat_amount_minor > 0;
export const money = (minor: number, currency = 'NGN') => new Intl.NumberFormat('en-NG', { style: 'currency', currency, maximumFractionDigits: minor % 100 ? 2 : 0 }).format(minor / 100);
// Same rule as the server's invoice lines: the base price covers the included seats; each seat above costs the seat price.
export const seatsFor = (plan: PublicPlan, team: number) => Math.max(plan.included_seats, team);
export const fits = (plan: PublicPlan, team: number) => plan.max_seats === null || team <= plan.max_seats;
export const monthlyTotal = (plan: PublicPlan, team: number) => plan.base_amount_minor + Math.max(0, seatsFor(plan, team) - plan.included_seats) * plan.seat_amount_minor;
// Free first, then by price.
export const ordered = (plans: PublicPlan[]) => [...plans].sort((a, b) => Number(isPaid(a)) - Number(isPaid(b)) || a.base_amount_minor - b.base_amount_minor);

export function usePlans(product = 'hr'): PlansState {
  const [state, setState] = useState<PlansState>({ status: 'loading' });
  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading' });
    getJSON<{ plans: PublicPlan[] }>(`/public/billing/plans?product=${encodeURIComponent(product)}`, controller.signal)
      .then((data) => setState({ status: 'ready', plans: ordered(Array.isArray(data?.plans) ? data.plans : []) }))
      .catch(() => { if (!controller.signal.aborted) setState({ status: 'failed' }); });
    return () => controller.abort();
  }, [product]);
  return state;
}
