import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { Plan } from '@stechad/platform-client/contracts/billing';
import PlanCatalog from './PlanCatalog';
import { planFamilies } from './planFamilies';

const base = { product_key: 'hr', currency: 'NGN', seat_amount_minor: 0, included_seats: 5, max_seats: 5, trial_days: 14, grace_days: 7, features: {}, visibility: 'public', available: true };
const plan = (plan_key: string, version: number, extra: Partial<Plan> = {}): Plan => ({ ...base, plan_id: `${plan_key}-${version}`, plan_key, version, name: plan_key, base_amount_minor: 0, ...extra });
const plans = [
  plan('free', 1, { name: 'HR Free' }),
  plan('st', 1, { name: 'Standard', base_amount_minor: 300000 }),
  plan('st', 2, { name: 'Standard', base_amount_minor: 300000, available: false }),
  plan('st', 3, { name: 'Standard', base_amount_minor: 350000 }),
  plan('legacy', 1, { name: 'Preserved legacy HR', visibility: 'internal', max_seats: null }),
  plan('old', 1, { name: 'Old Pro', available: false }),
];

it('groups versions into one plan, current being the newest available version', () => {
  const families = planFamilies(plans);
  expect(families.map((family) => family.current.plan_id)).toEqual(['free-1', 'legacy-1', 'st-3', 'old-1']);
  expect(families.find((family) => family.key === 'hr:st')?.versions.map((row) => row.version)).toEqual([3, 2, 1]);
  expect(planFamilies([plan('st', 1), plan('st', 2, { available: false })])[0].current.version).toBe(1);
});

it('shows one row per plan, folds versions away and hides retired plans until asked', () => {
  const onNewVersion = vi.fn(), onAvailability = vi.fn();
  render(<PlanCatalog plans={plans} canManage onNewVersion={onNewVersion} onAvailability={onAvailability} onEdit={() => {}} onDelete={() => {}} onMove={() => {}} onCancelMove={() => {}} />);
  expect(screen.getByText('4 plans · 6 versions. Each row shows the newest available version.')).toBeInTheDocument();
  expect(screen.getAllByRole('row')).toHaveLength(4); // header + three available plans
  expect(screen.queryByText('Old Pro')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'New version of Preserved legacy HR' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'New version of Standard' }));
  expect(onNewVersion).toHaveBeenCalledWith(expect.objectContaining({ plan_id: 'st-3' }));

  const history = screen.getByRole('button', { name: /v3 · 3 versions/ });
  expect(history).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(history);
  const list = screen.getByRole('list', { name: 'Standard versions' });
  expect(within(list).getAllByRole('listitem')).toHaveLength(3);
  fireEvent.click(within(list).getByRole('button', { name: 'Make available Standard version 2' }));
  expect(onAvailability).toHaveBeenCalledWith(expect.objectContaining({ plan_id: 'st-2' }));
  expect(within(list).getByRole('button', { name: 'Retire Standard version 1' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Show retired plans (1)' }));
  expect(screen.getByText('Old Pro')).toBeInTheDocument();
});

it('keeps viewers read-only', () => {
  render(<PlanCatalog plans={plans} canManage={false} onNewVersion={() => {}} onAvailability={() => {}} onEdit={() => {}} onDelete={() => {}} onMove={() => {}} onCancelMove={() => {}} />);
  expect(screen.queryByRole('button', { name: /New version of|Retire|Make available/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /v3 · 3 versions/ }));
  expect(screen.queryByRole('button', { name: /Retire|Make available|Edit|Delete|Move|Cancel/ })).not.toBeInTheDocument();
});

it('offers a plan move from the current version and a way to cancel one that is scheduled', () => {
  const onMove = vi.fn(), onCancelMove = vi.fn();
  const moving = plans.map((row) => row.plan_id === 'st-3' ? { ...row, moving_here: 2 } : row);
  render(<PlanCatalog plans={moving} canManage onNewVersion={() => {}} onAvailability={() => {}} onEdit={() => {}} onDelete={() => {}} onMove={onMove} onCancelMove={onCancelMove} />);
  expect(screen.getByText('· 2 moving at renewal')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /v3 · 3 versions/ }));
  const list = screen.getByRole('list', { name: 'Standard versions' });
  expect(within(list).getAllByRole('button', { name: /^Move subscribers/ })).toHaveLength(1);
  fireEvent.click(within(list).getByRole('button', { name: 'Move subscribers to Standard version 3' }));
  expect(onMove).toHaveBeenCalledWith(expect.objectContaining({ plan_id: 'st-3' }));
  expect(within(list).getByText('2 moving here at renewal')).toBeInTheDocument();
  fireEvent.click(within(list).getByRole('button', { name: 'Cancel the move to Standard version 3' }));
  expect(onCancelMove).toHaveBeenCalledWith(expect.objectContaining({ plan_id: 'st-3' }));
});
