import { expect, it } from 'vitest';
import { date, planKeyFor } from './billing';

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
