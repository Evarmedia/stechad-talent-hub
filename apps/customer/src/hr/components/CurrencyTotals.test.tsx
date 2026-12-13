import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import CurrencyTotals from './CurrencyTotals';
import { formatAmount, totalsByCurrency } from '../lib/expenseTotals';

it('totals each currency separately, most-used first, and never adds currencies together', () => {
  const totals = totalsByCurrency([
    { amount: 20, currency: 'USD', status: 'Approved' }, { amount: '1000', currency: 'NGN', status: 'Pending' },
    { amount: 2500.5, currency: 'NGN', status: 'Receipt Verified' }, { amount: 3000, currency: 'ngn', status: 'Paid' }, { amount: 25, currency: 'USD', status: 'Rejected' }, { amount: 400, currency: 'NGN', status: 'Rejected' },
  ]);
  expect(totals).toEqual([{ currency: 'NGN', claims: 4, amount: 6900.5, approved: 5500.5 }, { currency: 'USD', claims: 2, amount: 45, approved: 20 }]);
  render(<p data-testid="total"><CurrencyTotals totals={totals} empty="No claims yet" /></p>);
  expect(screen.getByTestId('total')).toHaveTextContent('₦6,900.50·, $45');
});

it('says so when there is nothing to total', () => {
  render(<><p data-testid="none"><CurrencyTotals totals={[]} empty="No claims yet" /></p><p data-testid="approved"><CurrencyTotals totals={[{ currency: 'NGN', claims: 1, amount: 500, approved: 0 }]} field="approved" empty="Nothing approved yet" /></p></>);
  expect(screen.getByTestId('none')).toHaveTextContent('No claims yet');
  expect(screen.getByTestId('approved')).toHaveTextContent('Nothing approved yet');
  expect(formatAmount(158750, 'NGN')).toBe('₦158,750'); expect(formatAmount(12.5, 'EUR')).toBe('€12.50');
});
