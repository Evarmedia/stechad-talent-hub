import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it } from 'vitest';
import { TooltipProvider } from '@stechad/ui/tooltip';
import type { Product } from '@stechad/platform-client/contracts/products';
import ConsoleRail from './ConsoleRail';
import { ConsoleContext, type ConsoleState } from './console';

const state = (canManage: boolean, pendingJoins = 0, talentPage = false): ConsoleState => ({
  catalog: { can_manage: canManage, products: [{ product_key: 'hr', name: 'HR', status: 'available' }, { product_key: 'crm', name: 'CRM', status: 'coming_soon' }] as Product[] },
  loading: false, error: '', reload: () => {}, pendingJoins, talentPage, pendingSignups: talentPage ? 4 : 0, setPendingSignups: () => {},
});
const renderRail = (value: ConsoleState) => render(<MemoryRouter initialEntries={['/dashboard/staff']}><TooltipProvider><ConsoleContext.Provider value={value}><ConsoleRail current="hr" /></ConsoleContext.Provider></TooltipProvider></MemoryRouter>);

it('marks the open product and links every item to its console page', () => {
  renderRail(state(true, 3));
  const rail = screen.getByRole('navigation', { name: 'Products and organization' });
  expect(rail).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'HR' })).toHaveAttribute('aria-current', 'page');
  expect(screen.getByRole('link', { name: 'HR' })).toHaveAttribute('href', '/organization/products/hr');
  expect(screen.getByRole('link', { name: 'CRM (coming soon)' })).toHaveAttribute('href', '/organization/products/crm');
  expect(screen.getByRole('link', { name: 'Members, 3 waiting to join' })).toHaveAttribute('href', '/organization/members');
  expect(screen.getByRole('link', { name: 'Billing' })).toHaveAttribute('href', '/organization/billing');
  expect(screen.getByRole('link', { name: 'Organization settings' })).toHaveAttribute('href', '/organization/settings');
  expect(screen.queryByRole('link', { name: 'Talent page' })).not.toBeInTheDocument();
});

it('links the talent page only for people whose plan includes it and who may edit it', () => {
  renderRail(state(true, 0, true));
  expect(screen.getByRole('link', { name: 'Talent page, 4 waiting for approval' })).toHaveAttribute('href', '/organization/talent-page');
});

it('shows members only products and settings', () => {
  renderRail(state(false));
  expect(screen.getByRole('link', { name: 'HR' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Organization settings' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /Members/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Billing' })).not.toBeInTheDocument();
});
