import { Minus, Plus } from 'lucide-react';
import { useId, useState } from 'react';
import { pricing } from '../content/site';
import { appLink, type HostConfig } from '../hosts';
import { fits, isPaid, money, monthlyTotal, seatsFor, usePlans, type PlanFeature, type PublicPlan } from '../lib/plans';
import { CheckItem, SmartLink } from './ui';
import { primaryButton, quietButton, textLink } from './styles';

const MAX_TEAM = 100000;
// Where a plan's button goes: sign-up carries the plan and seats through to a checkout that is already filled in.
const checkoutHref = (config: HostConfig, plan: PublicPlan, team: number) => isPaid(plan)
  ? appLink(config, `/get-started?product=${plan.product_key}&plan=${encodeURIComponent(plan.plan_id)}&seats=${seatsFor(plan, team)}`)
  : appLink(config, `/get-started?product=${plan.product_key}`);

// Payroll is priced for each person paid, often from the first one. Without a price there is nothing to count.
const payrollPrice = ({ unit_amount_minor, included_units }: PlanFeature) => unit_amount_minor > 0 ? `${money(unit_amount_minor)} for each person paid${included_units ? `, after the first ${included_units} each month` : ''}` : '';
function featureText(key: string, feature: PlanFeature | undefined) {
  if (!feature?.enabled) return 'Not included';
  if (key === 'hr.payroll') return payrollPrice(feature) || 'Included';
  const unit = pricing.meters[key];
  if (!unit || feature.included_units === null) return 'Included';
  const extra = feature.unit_amount_minor > 0 ? `, then ${money(feature.unit_amount_minor)} each` : '';
  return `${feature.included_units} ${unit} a month${extra}${feature.hard_limit !== null ? ` (up to ${feature.hard_limit})` : ''}`;
}
const cardTerms = (key: string, feature: PlanFeature) => {
  const terms = key === 'hr.payroll' ? payrollPrice(feature) : pricing.meters[key] && feature.included_units !== null ? `${feature.included_units} a month` : '';
  return terms && ` · ${terms}`;
};
const seatRange = (plan: PublicPlan) => plan.max_seats === null ? `${plan.included_seats}+ people` : plan.max_seats === plan.included_seats ? `Up to ${plan.max_seats} people` : `${plan.included_seats}–${plan.max_seats} people`;

function TeamSize({ value, onChange }: { value: number; onChange: (next: number) => void }) {
  const id = useId();
  const set = (next: number) => onChange(Math.min(MAX_TEAM, Math.max(1, Math.round(next) || 1)));
  return <div className="flex flex-wrap items-center gap-4">
    <label htmlFor={id} className="text-base font-semibold text-text-main">How many people will use HR?</label>
    <div className="flex items-center rounded-md border border-border bg-background">
      <button type="button" className="m-press flex h-11 w-11 items-center justify-center text-text-main disabled:opacity-40" aria-label="One person fewer" disabled={value <= 1} onClick={() => set(value - 1)}><Minus className="h-4 w-4" aria-hidden /></button>
      <input id={id} type="number" inputMode="numeric" min={1} max={MAX_TEAM} value={value} onChange={(event) => set(Number(event.target.value))} className="h-11 w-20 border-x border-border bg-background text-center text-base font-semibold tabular-nums text-text-main focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
      <button type="button" className="m-press flex h-11 w-11 items-center justify-center text-text-main" aria-label="One person more" onClick={() => set(value + 1)}><Plus className="h-4 w-4" aria-hidden /></button>
    </div>
  </div>;
}

function PlanCard({ plan, team, config, highlighted }: { plan: PublicPlan; team: number; config: HostConfig; highlighted: boolean }) {
  const paid = isPaid(plan), fit = fits(plan, team), seats = seatsFor(plan, team);
  const included = Object.entries(plan.features).filter(([, feature]) => feature.enabled).map(([key]) => key);
  return <article aria-labelledby={`plan-${plan.plan_id}`} className={`m-lift flex flex-col rounded-xl border bg-background p-6 ${highlighted && fit ? 'border-primary ring-1 ring-primary' : 'border-border'} ${fit ? '' : 'opacity-75'}`}>
    <div className="flex items-start justify-between gap-3">
      <h3 id={`plan-${plan.plan_id}`} className="font-montserrat text-xl font-extrabold text-text-main">{plan.name}</h3>
      {paid && plan.trial_days > 0 && <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">{plan.trial_days}-day free trial</span>}
    </div>
    <p className="mt-1 text-sm text-text-muted">{seatRange(plan)}</p>
    <p className="mt-6 flex items-baseline gap-2"><span className="font-montserrat text-4xl font-extrabold tabular-nums text-text-main">{money(fit ? monthlyTotal(plan, team) : plan.base_amount_minor, plan.currency)}</span><span className="text-sm text-text-muted">/ month</span></p>
    <p className="mt-1 min-h-10 text-sm text-text-muted">{!paid ? 'No payment, no card.' : !fit ? `For more than ${plan.max_seats} people, talk to sales.` : `For ${seats} ${seats === 1 ? 'person' : 'people'}: ${plan.included_seats} included${plan.seat_amount_minor && plan.max_seats !== plan.included_seats ? `, then ${money(plan.seat_amount_minor, plan.currency)} per extra person` : ''}.`}</p>
    <ul className="mt-6 flex-1 space-y-2.5 text-sm text-text-main">{included.map((key) => <CheckItem key={key}>{pricing.features[key] || key}{cardTerms(key, plan.features[key])}</CheckItem>)}</ul>
    {fit
      ? <a className={`${highlighted ? primaryButton : quietButton} mt-8 w-full`} href={checkoutHref(config, plan, team)}>{paid ? `Choose ${plan.name}` : 'Start free'}</a>
      : <SmartLink className={`${quietButton} mt-8 w-full`} to={`/contact?topic=sales&product=${plan.product_key}`}>Talk to sales</SmartLink>}
  </article>;
}

function Comparison({ plans }: { plans: PublicPlan[] }) {
  const keys = Object.keys(pricing.features).filter((key) => plans.some((plan) => plan.features[key]));
  return <div className="mt-16">
    <h3 className="font-montserrat text-2xl font-extrabold text-text-main">Compare plans</h3>
    <div className="mt-6 overflow-x-auto rounded-xl border border-border">
      <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
        <caption className="sr-only">Features and limits of each plan</caption>
        <thead className="bg-muted"><tr><th scope="col" className="px-4 py-3 font-semibold text-text-main">Feature</th>{plans.map((plan) => <th key={plan.plan_id} scope="col" className="px-4 py-3 font-semibold text-text-main">{plan.name}</th>)}</tr></thead>
        <tbody className="divide-y divide-border">
          <tr><th scope="row" className="px-4 py-3 font-medium text-text-main">People</th>{plans.map((plan) => <td key={plan.plan_id} className="px-4 py-3 tabular-nums text-text-muted">{seatRange(plan)}</td>)}</tr>
          <tr><th scope="row" className="px-4 py-3 font-medium text-text-main">Price</th>{plans.map((plan) => <td key={plan.plan_id} className="px-4 py-3 tabular-nums text-text-muted">{isPaid(plan) ? `${money(plan.base_amount_minor, plan.currency)} a month${plan.seat_amount_minor && plan.max_seats !== plan.included_seats ? ` + ${money(plan.seat_amount_minor, plan.currency)} per extra person` : ''}` : 'Free'}</td>)}</tr>
          <tr><th scope="row" className="px-4 py-3 font-medium text-text-main">Free trial</th>{plans.map((plan) => <td key={plan.plan_id} className="px-4 py-3 text-text-muted">{isPaid(plan) && plan.trial_days ? `${plan.trial_days} days` : '—'}</td>)}</tr>
          {keys.map((key) => <tr key={key}><th scope="row" className="px-4 py-3 font-medium text-text-main">{pricing.features[key]}</th>{plans.map((plan) => <td key={plan.plan_id} className="px-4 py-3 text-text-muted">{featureText(key, plan.features[key])}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  </div>;
}

export default function PlanCatalog({ config, product = 'hr', compare = true }: { config: HostConfig; product?: string; compare?: boolean }) {
  const state = usePlans(product);
  const [team, setTeam] = useState(5);
  if (state.status === 'loading') return <div role="status" className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3" aria-label="Loading plans">{[0, 1].map((key) => <div key={key} className="h-96 animate-pulse rounded-xl bg-muted" />)}</div>;
  if (state.status === 'failed' || !state.plans.length) return <div className="mt-10 rounded-xl border border-border p-6"><p className="font-semibold text-text-main">Prices can’t be shown right now.</p><p className="mt-2 text-sm text-text-muted">HR Free needs no payment, so you can <a className={textLink} href={appLink(config, '/get-started?product=hr')}>start free</a> now, or <SmartLink className={textLink} to="/contact?topic=sales&product=hr">ask sales</SmartLink> for current prices.</p></div>;
  const plans = state.plans;
  // The cheapest plan that fits the team is the suggested one.
  const suggested = plans.find((plan) => fits(plan, team))?.plan_id;
  return <div className="mt-10">
    <TeamSize value={team} onChange={setTeam} />
    <div className={`mt-8 grid gap-6 ${plans.length > 2 ? 'md:grid-cols-2 lg:grid-cols-3' : 'md:grid-cols-2'}`}>{plans.map((plan) => <PlanCard key={plan.plan_id} plan={plan} team={team} config={config} highlighted={plan.plan_id === suggested} />)}</div>
    <p className="mt-6 text-sm text-text-muted">You create your account and organization first, then pay on a checkout that is already filled in. Need something else? <SmartLink className={textLink} to={`/contact?topic=sales&product=${product}`}>Talk to sales</SmartLink>.</p>
    {compare && <Comparison plans={plans} />}
  </div>;
}

export function PricingFAQ() {
  return <div className="grid gap-10 lg:grid-cols-[1fr_2fr]">
    <h2 id="faq-title" className="font-montserrat text-3xl font-extrabold tracking-tight text-text-main">Billing questions</h2>
    <div className="divide-y divide-border border-y border-border">{pricing.faq.map((item) => <details key={item.q} className="group py-1">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-3 font-semibold text-text-main [&::-webkit-details-marker]:hidden">{item.q}<Plus className="h-5 w-5 shrink-0 text-primary transition-transform group-open:rotate-45" aria-hidden /></summary>
      <p className="pb-4 leading-relaxed text-text-muted">{item.a}</p>
    </details>)}</div>
  </div>;
}
