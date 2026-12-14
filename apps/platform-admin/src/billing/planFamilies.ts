import type { Plan } from '@stechad/platform-client/contracts/billing';

// Versions of one plan share its key. The current version is the newest one people can
// choose; a plan with no available version shows its newest.
export type PlanFamily = { key: string; current: Plan; versions: Plan[]; available: boolean };
export function planFamilies(plans: Plan[]): PlanFamily[] {
  const groups = new Map<string, Plan[]>();
  for (const plan of plans) groups.set(`${plan.product_key}:${plan.plan_key}`, [...(groups.get(`${plan.product_key}:${plan.plan_key}`) || []), plan]);
  return [...groups].map(([key, rows]) => {
    const versions = [...rows].sort((a, b) => b.version - a.version);
    const current = versions.find((plan) => plan.available) || versions[0];
    return { key, current, versions, available: versions.some((plan) => plan.available) };
  }).sort((a, b) => Number(b.available) - Number(a.available) || a.current.base_amount_minor - b.current.base_amount_minor || a.current.name.localeCompare(b.current.name));
}
