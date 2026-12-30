import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import HolidayCalendar from './HolidayCalendar';

const holidays = [
  { id: 'c', name: 'Christmas Day', date: '2026-12-25' }, { id: 'e', name: 'Eid-el-Fitr', date: '2027-03-10', expected: true, note: '7 organizations' },
  { id: 'n', name: "New Year's Day", date: '2027-01-01' }, { id: 'o', name: 'Founders day', date: '2027-01-01', note: 'Optional' },
];
const day = (name: string) => screen.getByRole('button', { name });
const row = (name: string) => within(screen.getByRole('region')).getByText(name).closest('li')!;

it('opens on the year of the next holiday, and each day sits under its weekday', () => {
  render(<HolidayCalendar today="2026-12-30" holidays={holidays} />);
  expect(screen.getByRole('heading', { name: '2027' })).toBeInTheDocument(); expect(screen.getByRole('heading', { name: '3 holidays in 2027' })).toBeInTheDocument();
  expect(day("Friday 1 January, Founders day, New Year's Day")).toHaveStyle({ gridColumnStart: '5' }); // Friday is the fifth column
  expect(row("New Year's Day")).toHaveTextContent('Friday, in 2 days'); expect(row('Eid-el-Fitr')).toHaveTextContent('Expected'); expect(row('Founders day')).toHaveTextContent('Optional');
});
it('marks a chosen day in the list, and a chosen row in the calendar', () => {
  render(<HolidayCalendar today="2026-12-30" holidays={holidays} rowActions={each => <button>Edit {each.name}</button>} />);
  fireEvent.click(day('Wednesday 10 March, Eid-el-Fitr, expected'));
  expect(within(row('Eid-el-Fitr')).getAllByRole('button')[0]).toHaveAttribute('aria-pressed', 'true'); expect(day('Edit Eid-el-Fitr')).toBeInTheDocument();
  fireEvent.click(within(row("New Year's Day")).getAllByRole('button')[0]);
  expect(day("Friday 1 January, Founders day, New Year's Day")).toHaveAttribute('aria-pressed', 'true'); expect(day('Wednesday 10 March, Eid-el-Fitr, expected')).toHaveAttribute('aria-pressed', 'false');
});
it('moves only between years that have something, and says when there is nothing', () => {
  const { rerender } = render(<HolidayCalendar today="2026-12-30" holidays={holidays} />);
  expect(day('Next year')).toBeDisabled(); fireEvent.click(day('Previous year'));
  expect(screen.getByRole('heading', { name: '1 holiday in 2026' })).toBeInTheDocument(); expect(day('Previous year')).toBeDisabled();
  rerender(<HolidayCalendar today="2026-12-30" holidays={[]} />);
  expect(screen.getByText('No holidays coming up')).toBeInTheDocument(); expect(screen.getByText('No holidays in 2026.')).toBeInTheDocument();
});
it('starts the phone strip at the next holiday again after folding', () => {
  // jsdom has no layout: every month is 100 wide.
  const left = vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (this: HTMLElement) { return this.parentElement?.getAttribute('role') === 'group' ? [...this.parentElement.children].indexOf(this) * 100 : 0; });
  render(<HolidayCalendar collapsible today="2027-01-02" holidays={holidays} />); const strip = () => screen.getByRole('group');
  expect(strip().scrollLeft).toBe(200); // March
  fireEvent.click(day('Holiday calendar')); expect(screen.queryByRole('group')).not.toBeInTheDocument();
  fireEvent.click(day('Holiday calendar')); expect(strip().scrollLeft).toBe(200); left.mockRestore();
});
