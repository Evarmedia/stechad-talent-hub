import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import api from '@stechad/platform-client/apiService';
import PlatformAI, { type AiView } from './PlatformAI';
import type { PlatformIdentity } from './PlatformApp';

const slot = (model: string) => ({ model, input_usd_per_mtok: 0, output_usd_per_mtok: 0 });
const view = (): AiView => ({
  settings: { enabled: true, primary: 'gemini', fallback_enabled: true, fallback_order: ['groq', 'anthropic'], spend_cap_usd: 50, legacy_cap: 50, default_cap: 50, assistant_daily_messages: 100,
    providers: { gemini: { enabled: true, fast: slot('gemini-2.5-flash'), smart: slot('gemini-2.5-pro') }, groq: { enabled: true, fast: slot('llama-3.1-8b-instant'), smart: slot('llama-3.3-70b-versatile') }, anthropic: { enabled: true, fast: slot('claude-haiku-5-5'), smart: slot('claude-opus-5-5') } } },
  providers: [{ key: 'gemini', name: 'Google Gemini', capabilities: ['text'], configured: true }, { key: 'groq', name: 'Groq', capabilities: ['text'], configured: true }, { key: 'anthropic', name: 'Anthropic Claude', capabilities: ['text'], configured: false }],
  spend: { month_start: '2026-12-01T00:00:00Z', spent_usd: 1.5, cap_usd: 50 },
  usage: { requests: 3, failed: 1, fell_back: 1, by_provider: [{ provider_key: 'gemini', requests: 3, cost_usd: 1.5 }], by_task: [{ task_key: 'job_description', requests: 3, cost_usd: 1.5 }] },
});
const ok = (config: unknown, data: unknown) => ({ config, data: { success: true, data }, status: 200, statusText: 'OK', headers: {} });
const identity = (permissions: string[]) => ({ permissions } as unknown as PlatformIdentity);

it('shows settings and usage read-only without platform.ai.manage', async () => {
  api.setToken('ai-viewer');
  api.api.defaults.adapter = async config => ok(config, view()) as never;
  render(<PlatformAI identity={identity(['platform.ai.read'])} onAuthorizationChanged={() => {}} />);
  expect(await screen.findByText(/Spent \$1\.50 of \$50\.00 · 3 requests · 1 failed/)).toBeInTheDocument();
  expect(screen.getByText('Key not set in the server environment')).toBeInTheDocument();
  expect(screen.getByLabelText('Primary provider')).toBeDisabled();
  expect(screen.queryByRole('button', { name: 'Save AI settings' })).not.toBeInTheDocument();
});

it('saves the whole record with the fallback order and an audit reason', async () => {
  api.setToken('ai-manager');
  const sent: { settings: AiView['settings']; reason: string }[] = [];
  api.api.defaults.adapter = async config => {
    if (config.method?.toLowerCase() === 'put') { const body = JSON.parse(config.data); sent.push(body); return ok(config, { ...view(), settings: body.settings }) as never; }
    return ok(config, view()) as never;
  };
  render(<PlatformAI identity={identity(['platform.ai.read', 'platform.ai.manage'])} onAuthorizationChanged={() => {}} />);
  const primary = await screen.findByLabelText('Primary provider');
  fireEvent.change(primary, { target: { value: 'groq' } });
  fireEvent.click(within(screen.getByRole('list', { name: 'Fallback order' })).getByRole('button', { name: /Move up Google Gemini/ }));
  fireEvent.change(screen.getByLabelText('Monthly spend cap (USD)'), { target: { value: '80' } });
  fireEvent.change(screen.getByLabelText('Assistant messages per person a day'), { target: { value: '40' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save AI settings' }));
  const dialog = await screen.findByRole('alertdialog');
  fireEvent.change(within(dialog).getByLabelText('Reason'), { target: { value: 'Gemini quota exhausted' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save settings' }));
  await waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0]).toMatchObject({ reason: 'Gemini quota exhausted', settings: { primary: 'groq', fallback_order: ['gemini', 'anthropic'], spend_cap_usd: 80, assistant_daily_messages: 40 } });
  expect(Object.keys(sent[0].settings.providers)).toEqual(['gemini', 'groq', 'anthropic']);
});

it('refuses a blank cap before asking for a reason', async () => {
  api.setToken('ai-manager');
  api.api.defaults.adapter = async config => ok(config, view()) as never;
  render(<PlatformAI identity={identity(['platform.ai.read', 'platform.ai.manage'])} onAuthorizationChanged={() => {}} />);
  const cap = await screen.findByLabelText('Requests per organization a month, Preserved legacy HR');
  fireEvent.change(cap, { target: { value: '' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save AI settings' }));
  expect(await screen.findByText('Enter a whole number of requests, 0 or more.')).toBeInTheDocument();
  expect(cap).toHaveFocus();
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
});

it('focuses the first invalid field in page order', async () => {
  api.setToken('ai-manager');
  api.api.defaults.adapter = async config => ok(config, view()) as never;
  render(<PlatformAI identity={identity(['platform.ai.read', 'platform.ai.manage'])} onAuthorizationChanged={() => {}} />);
  const price = await screen.findAllByLabelText('Input, $ per 1M tokens');
  fireEvent.change(screen.getByLabelText('Requests per organization a month, Preserved legacy HR'), { target: { value: '' } });
  fireEvent.change(price[1], { target: { value: '' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save AI settings' }));
  await waitFor(() => expect(price[1]).toHaveFocus());
});

it('offers each provider its listed models, keeps an unlisted saved model visible, and falls back to typing', async () => {
  api.setToken('ai-manager');
  const data = view();
  data.providers[0].models = ['gemini-3.5-flash-lite', 'gemini-3.5-flash'];
  data.providers[1].models = null;
  api.api.defaults.adapter = async config => ok(config, data) as never;
  render(<PlatformAI identity={identity(['platform.ai.read', 'platform.ai.manage'])} onAuthorizationChanged={() => {}} />);
  await screen.findAllByRole('combobox');
  const selects = screen.getAllByRole('combobox').filter(element => element.id.startsWith('ai-gemini-'));
  expect(selects).toHaveLength(2);
  expect(within(selects[0]).getByRole('option', { name: 'gemini-2.5-flash (not offered for this key)' })).toBeInTheDocument();
  fireEvent.change(selects[0], { target: { value: 'gemini-3.5-flash-lite' } });
  expect(selects[0]).toHaveValue('gemini-3.5-flash-lite');
  expect(document.getElementById('ai-groq-fast-model')?.tagName).toBe('INPUT');
});
