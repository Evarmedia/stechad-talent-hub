import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import api from '@stechad/platform-client/apiService';
import PaymentProviders, { type PaymentProvider } from './PaymentProviders';

const provider = (key: string, name: string, enabled: boolean, recurring = true): PaymentProvider => ({ provider_key: key, name, enabled, configuration: 'configured', mode: 'test', automatic_renewal_supported: recurring, updated_at: null });
const ok = (config: unknown, data: unknown) => ({ config, data: { success: true, data }, status: 200, statusText: 'OK', headers: {} });

it('lists providers read-only for viewers', async () => {
  api.setToken('billing-viewer');
  api.api.defaults.adapter = async config => ok(config, { providers: [provider('paystack', 'Paystack', true), provider('fairsure', 'FairsurePay', false, false)] }) as never;
  render(<PaymentProviders canManage={false} onAuthorizationChanged={() => {}} />);
  expect(await screen.findByRole('heading', { name: 'FairsurePay' })).toBeInTheDocument();
  expect(screen.getByText('Manual renewal only')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Enable|Disable/ })).not.toBeInTheDocument();
});

it('enables a provider only after an audit reason', async () => {
  api.setToken('billing-manager');
  const sent: unknown[] = [];
  let flutterwave = provider('flutterwave', 'Flutterwave', false);
  api.api.defaults.adapter = async config => {
    if (config.method?.toLowerCase() === 'patch') { expect(config.url).toBe('/platform/billing/providers/flutterwave'); sent.push(JSON.parse(config.data)); flutterwave = { ...flutterwave, enabled: true }; return ok(config, { provider: flutterwave }) as never; }
    return ok(config, { providers: [flutterwave] }) as never;
  };
  render(<PaymentProviders canManage onAuthorizationChanged={() => {}} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Enable Flutterwave' }));
  const dialog = await screen.findByRole('alertdialog');
  fireEvent.change(within(dialog).getByLabelText('Reason'), { target: { value: 'Sandbox keys installed' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Enable provider' }));
  await waitFor(() => expect(sent).toEqual([{ enabled: true, reason: 'Sandbox keys installed' }]));
  expect(await screen.findByRole('button', { name: 'Disable Flutterwave' })).toBeInTheDocument();
});

it('explains that production refuses test keys', async () => {
  api.setToken('billing-viewer');
  api.api.defaults.adapter = async config => ok(config, { providers: [{ ...provider('paystack', 'Paystack', true), configuration: 'test_mode_blocked' }] }) as never;
  render(<PaymentProviders canManage={false} onAuthorizationChanged={() => {}} />);
  expect(await screen.findByText(/Test keys are not allowed in production/)).toBeInTheDocument();
  expect(screen.queryByText(/test mode/)).not.toBeInTheDocument();
});
