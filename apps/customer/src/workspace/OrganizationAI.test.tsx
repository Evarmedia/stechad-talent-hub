import type { InternalAxiosRequestConfig } from 'axios';
import { expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import api from '@stechad/platform-client/apiService';
import OrganizationAI, { type OrganizationAi } from './OrganizationAI';

const reply = (config: InternalAxiosRequestConfig, data: unknown) => ({ config, status: 200, statusText: 'OK', headers: {}, data: { success: true, data } });
const serve = (initial: OrganizationAi) => {
  let state = initial; const sent: unknown[] = [];
  api.setToken('identity');
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    expect(String(config.url).replace(/^\/+/, '')).toBe('organizations/a/ai');
    if (config.method?.toLowerCase() === 'patch') { const body = JSON.parse(config.data); sent.push(body); state = { ...state, enabled: body.enabled }; }
    return reply(config, state);
  };
  return sent;
};
const on: OrganizationAi = { enabled: true, can_manage: true, platform_enabled: true, spend_paused: false, included: true, allowance: { used: 12, limit: 50, period_end: '2027-01-14T00:00:00Z' } };

it('an owner turns AI off for the organization after confirming', async () => {
  const sent = serve(on);
  render(<OrganizationAI base="organizations/a" />);
  expect(await screen.findByText('On for everyone in this organization.')).toBeInTheDocument();
  expect(screen.getByText(/12 of 50 AI requests used this billing period/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Turn off AI features' }));
  fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Turn off' }));
  await waitFor(() => expect(sent).toEqual([{ enabled: false }]));
  expect(await screen.findByText('Off for everyone in this organization.')).toBeInTheDocument();
});

it('a member sees the state but cannot change it', async () => {
  serve({ ...on, can_manage: false });
  render(<OrganizationAI base="organizations/a" />);
  expect(await screen.findByText('On for everyone in this organization.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Turn (off|on) AI features/ })).not.toBeInTheDocument();
});

it('a plan without AI says so and offers no switch', async () => {
  serve({ ...on, included: false, allowance: null });
  render(<OrganizationAI base="organizations/a" />);
  expect(await screen.findByText('Your plan does not include AI features.')).toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

it('a reached spend cap says AI is paused until next month', async () => {
  serve({ ...on, spend_paused: true });
  render(<OrganizationAI base="organizations/a" />);
  expect(await screen.findByText('AI is paused until next month. Everything else works as usual.')).toBeInTheDocument();
});
