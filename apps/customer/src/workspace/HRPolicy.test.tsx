import type { InternalAxiosRequestConfig } from 'axios';
import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import api from '@stechad/platform-client/apiService';
import HRPolicy, { HR_POLICY_MAX } from './HRPolicy';

const reply = (config: InternalAxiosRequestConfig, data: unknown, status = 200) => ({ config, status, statusText: 'OK', headers: {}, data });

it('shows members the rendered policy, or says none is added, with no editor', () => {
  const { rerender } = render(<HRPolicy base="organizations/a" canManage={false} policy={'# Leave\n\n20 days a year.'} onSaved={() => {}} />);
  expect(screen.getByRole('region', { name: 'HR policy' })).toHaveTextContent('20 days a year.');
  expect(screen.getByRole('heading', { level: 3, name: 'Leave' })).toBeInTheDocument();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  rerender(<HRPolicy base="organizations/a" canManage={false} policy="" onSaved={() => {}} />);
  expect(screen.getByText(/has not added an HR policy yet/)).toBeInTheDocument();
});

it('lets an admin write, preview and save the policy, and blocks one that is too long', async () => {
  const sent: unknown[] = [];
  api.setToken('identity');
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    sent.push({ url: config.url, method: config.method, body: JSON.parse(config.data) });
    if (sent.length === 1) throw Object.assign(new Error('Request failed'), { isAxiosError: true, config, response: reply(config, { success: false, message: 'Organization administrator access is required' }, 403) });
    return reply(config, { success: true, data: { organization: { settings: { hr_policy: '# Leave\n\n**20 days**' } } } });
  };
  const onSaved = vi.fn();
  render(<HRPolicy base="organizations/a" canManage policy="" onSaved={onSaved} />);
  const box = screen.getByLabelText('Policy text');
  expect(screen.getByRole('button', { name: 'Save policy' })).toBeDisabled();
  fireEvent.change(box, { target: { value: '  # Leave\n\n**20 days**  ' } });
  fireEvent.mouseDown(screen.getByRole('tab', { name: 'Preview' }), { button: 0 });
  expect(screen.getByRole('heading', { level: 3, name: 'Leave' })).toBeInTheDocument();
  expect(screen.getByText('20 days').tagName).toBe('STRONG');
  fireEvent.click(screen.getByRole('button', { name: 'Save policy' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Organization administrator access is required');
  fireEvent.click(screen.getByRole('button', { name: 'Save policy' }));
  await vi.waitFor(() => expect(onSaved).toHaveBeenCalledWith('# Leave\n\n**20 days**'));
  expect(sent[1]).toEqual({ url: 'organizations/a/hr-policy', method: 'put', body: { hr_policy: '  # Leave\n\n**20 days**  ' } });

  fireEvent.mouseDown(screen.getByRole('tab', { name: 'Write' }), { button: 0 });
  fireEvent.change(screen.getByLabelText('Policy text'), { target: { value: 'x'.repeat(HR_POLICY_MAX + 1) } });
  expect(screen.getByText(/Shorten the policy to save it/)).toBeInTheDocument();
  expect(screen.getByLabelText('Policy text')).toHaveAttribute('aria-invalid', 'true');
  expect(screen.getByRole('button', { name: 'Save policy' })).toBeDisabled();
});
