import { expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Markdown } from './markdown';

it('renders the policy subset as elements: headings under the page, lists, bold, italic, safe links; HTML stays text', () => {
  const text = ['# Leave', '', 'You get **20 days** a *year*.', '', '- Sick leave: 10 days', '- Study leave', '  with approval', '', '1. Ask your manager', '2. Book it in Stechad', '', '## Expenses', 'See [the form](https://example.test/form) or [this](javascript:alert(1)).', '<script>alert(1)</script>'].join('\n');
  const { container } = render(<section><h2>HR policy</h2><Markdown text={text} /></section>);
  expect(screen.getByRole('heading', { level: 3, name: 'Leave' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 4, name: 'Expenses' })).toBeInTheDocument();
  expect(screen.getByText('20 days').tagName).toBe('STRONG');
  expect(screen.getByText('year').tagName).toBe('EM');
  expect([...container.querySelectorAll('ul li')].map(item => item.textContent)).toEqual(['Sick leave: 10 days', 'Study leave with approval']);
  expect(container.querySelectorAll('ol li')).toHaveLength(2);
  expect(screen.getByRole('link', { name: 'the form' })).toHaveAttribute('href', 'https://example.test/form');
  expect(screen.queryByRole('link', { name: 'this' })).not.toBeInTheDocument();
  expect(container.querySelector('script')).toBeNull();
  expect(screen.getByText(/<script>alert\(1\)<\/script>/)).toBeInTheDocument();
});
