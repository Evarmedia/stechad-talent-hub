import { expect, it } from 'vitest';
import { date, planKeyFor, trialLeft } from './billing';

it('names the month so billing periods cannot be misread', () => {
  const shown = date('2026-12-11T22:41:07Z');
  expect(shown).toMatch(/Dec/);
  expect(shown).toMatch(/2026/);
  expect(shown).not.toMatch(/\d{1,2}\/\d{1,2}\/\d{4}/);
});

it('derives a valid plan key from the plan name', () => {
  expect(planKeyFor('HR Pro')).toBe('hr_pro');
  expect(planKeyFor('  Growth  Plus 2026! ')).toBe('growth_plus_2026');
  expect(planKeyFor('Équipe')).toBe('equipe');
  expect(planKeyFor('100 Seats')).toBe('plan_100_seats');
  expect(planKeyFor('***')).toBe('');
  expect(planKeyFor('x'.repeat(80))).toHaveLength(64);
});
it('counts trial days left rounded up, names the end time on the last day, and flags the last three days', () => {
  const now = new Date(2026, 11, 12, 9, 0);
  expect(trialLeft(new Date(2026, 11, 20, 12, 0).toISOString(), now)).toEqual({ label: '9 days left', days: 9, urgent: false });
  expect(trialLeft(new Date(2026, 11, 14, 8, 0).toISOString(), now)).toMatchObject({ label: '2 days left', urgent: true });
  expect(trialLeft(new Date(2026, 11, 13, 8, 0).toISOString(), now)).toMatchObject({ label: '1 day left', urgent: true });
  expect(trialLeft(new Date(2026, 11, 12, 15, 40).toISOString(), now).label).toMatch(/^Ends today at /);
  expect(trialLeft(new Date(2026, 11, 12, 8, 0).toISOString(), now)).toEqual({ label: 'Trial ended', days: 0, urgent: true });
});
