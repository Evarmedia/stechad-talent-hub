import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import TypedConfirmDialog from './TypedConfirmDialog';

const show = (onConfirm: () => Promise<void>, onClose = vi.fn()) => { render(<TypedConfirmDialog title="Deactivate Kora?" description="Kora (kora) closes to members." consequences={['Members lose access.', 'Nothing is deleted.']} phrase="deactivate kora" action="Deactivate organization" busyAction="Deactivating…" onConfirm={onConfirm} onClose={onClose} />); return onClose; };

it('starts on Cancel and only enables the action once the phrase is typed, forgiving case and spaces', () => {
  show(async () => {});
  expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  expect(screen.getByText('Members lose access.')).toBeInTheDocument();
  const action = screen.getByRole('button', { name: 'Deactivate organization' });
  expect(action).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/To confirm, type/), { target: { value: 'deactivate kor' } });
  expect(action).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/To confirm, type/), { target: { value: '  Deactivate   KORA ' } });
  expect(action).toBeEnabled();
});

it('waits for the server, submits once, and keeps an error inside the dialog', async () => {
  let finish: (value?: unknown) => void = () => {};
  const onConfirm = vi.fn(() => new Promise<void>((_, reject) => { finish = () => reject({ message: 'Only organization owners can do this' }); }));
  const onClose = show(onConfirm);
  fireEvent.change(screen.getByLabelText(/To confirm, type/), { target: { value: 'deactivate kora' } });
  fireEvent.click(screen.getByRole('button', { name: 'Deactivate organization' }));
  fireEvent.click(screen.getByRole('button', { name: 'Deactivating…' }));
  expect(onConfirm).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  finish();
  expect(await screen.findByRole('alert')).toHaveTextContent('Only organization owners can do this');
  expect(onClose).not.toHaveBeenCalled();
});

it('closes after the server agrees', async () => {
  const onClose = show(async () => {});
  fireEvent.change(screen.getByLabelText(/To confirm, type/), { target: { value: 'deactivate kora' } });
  fireEvent.click(screen.getByRole('button', { name: 'Deactivate organization' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
});
