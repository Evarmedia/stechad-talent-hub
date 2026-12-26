import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import CodeConfirmDialog from './CodeConfirmDialog';

afterEach(() => { vi.useRealTimers(); });
const show = (props: Partial<Parameters<typeof CodeConfirmDialog>[0]> = {}) => {
  const onClose = vi.fn();
  render(<CodeConfirmDialog title="Enter the code" description="We sent a code to owner@example.test." action="Delete organization" busyAction="Deleting…" onConfirm={async () => {}} onResend={async () => {}} onClose={onClose} {...props} />);
  return onClose;
};
const field = () => screen.getByLabelText('Confirmation code');

it('focuses the code, keeps only digits and enables the action at six', () => {
  show();
  expect(field()).toHaveFocus();
  const action = screen.getByRole('button', { name: 'Delete organization' });
  fireEvent.change(field(), { target: { value: '12a 34' } });
  expect(field()).toHaveValue('1234'); expect(action).toBeDisabled();
  fireEvent.change(field(), { target: { value: '1234567' } });
  expect(field()).toHaveValue('123456'); expect(action).toBeEnabled();
});

it('sends the code once, keeps an error inline and clears the wrong code', async () => {
  let finish: () => void = () => {};
  const onConfirm = vi.fn(() => new Promise<void>((_, reject) => { finish = () => reject({ message: 'That code is wrong or has expired.' }); }));
  const onClose = show({ onConfirm });
  fireEvent.change(field(), { target: { value: '123456' } });
  fireEvent.click(screen.getByRole('button', { name: 'Delete organization' }));
  fireEvent.click(screen.getByRole('button', { name: 'Deleting…' }));
  expect(onConfirm).toHaveBeenCalledTimes(1); expect(onConfirm).toHaveBeenCalledWith('123456');
  await act(async () => { finish(); });
  expect(await screen.findByRole('alert')).toHaveTextContent('That code is wrong or has expired.');
  expect(field()).toHaveValue(''); expect(onClose).not.toHaveBeenCalled();
});

it('closes after the server accepts the code', async () => {
  const onClose = show();
  fireEvent.change(field(), { target: { value: '123456' } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Delete organization' })); });
  expect(onClose).toHaveBeenCalled();
});

it('lets a new code be sent only after a minute', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: false });
  const onResend = vi.fn(async () => {});
  show({ onResend });
  expect(screen.getByRole('button', { name: /Send a new code in 60s/ })).toBeDisabled();
  await act(async () => { vi.advanceTimersByTime(60_000); });
  const resend = screen.getByRole('button', { name: 'Send a new code' });
  expect(resend).toBeEnabled();
  await act(async () => { fireEvent.click(resend); });
  expect(onResend).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('status')).toHaveTextContent('We sent a new code');
  expect(screen.getByRole('button', { name: /Send a new code in 60s/ })).toBeDisabled();
});

it('follows the server: the expiry time and the resend time it gives', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: false });
  const expiresAt = new Date(Date.now() + 10 * 60_000).toISOString();
  show({ expiresAt, resendAt: Date.now() + 20_000 });
  expect(screen.getByText(/The code expires at/)).toHaveTextContent(new Date(expiresAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }));
  expect(screen.getByRole('button', { name: /Send a new code in 20s/ })).toBeDisabled();
});

it('waits as long as the server says when a resend comes too soon', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: false });
  const onResend = vi.fn(async () => { throw { status: 429, code: 'CONFIRMATION_CODE_RECENT', retry_at: new Date(Date.now() + 30_000).toISOString(), message: 'A code was just sent. Wait a minute before asking for another.' }; });
  show({ onResend, resendAt: Date.now() });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Send a new code' })); });
  expect(screen.getByRole('alert')).toHaveTextContent('A code was just sent');
  expect(screen.getByRole('button', { name: /Send a new code in 30s/ })).toBeDisabled();
});

it('waits a minute after a code that could not be emailed, and can use the plain button colour', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: false });
  show({ variant: 'default', resendAt: Date.now(), onResend: async () => { throw { status: 502, code: 'EMAIL_UNAVAILABLE', message: "We couldn't send the code. Try again in a minute." }; } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Send a new code' })); });
  expect(screen.getByRole('alert')).toHaveTextContent("We couldn't send the code"); expect(screen.getByRole('button', { name: /Send a new code in 60s/ })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Delete organization' })).not.toHaveClass('bg-destructive');
});
