import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import LoadingScreen from './LoadingScreen';
it('announces what is loading behind the brand mark', () => {
  render(<LoadingScreen label="Loading organization" detail="Getting your workspace ready" />);
  const status = screen.getByRole('status');
  expect(status).toHaveTextContent('Loading organization');
  expect(status).toHaveTextContent('Getting your workspace ready');
  expect(screen.getByRole('progressbar', { name: 'Loading organization' })).toBeInTheDocument();
});
