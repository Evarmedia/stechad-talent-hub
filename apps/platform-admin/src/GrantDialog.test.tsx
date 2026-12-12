import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import api from '@stechad/platform-client/apiService';
import GrantDialog from './GrantDialog';
const id = '3f2a9c1e-7b4d-4e2a-9c1f-0a1b2c3d4e5f';
type Handler = (url: string, config: { method?: string; data?: string; params?: Record<string, unknown> }) => unknown;
const serve = (handler: Handler = () => ({})) => {
  api.setToken('super');
  api.api.defaults.adapter = async config => {
    if (config.url === '/platform/roles') return { config, status: 200, statusText: 'OK', headers: {}, data: { data: { roles: [{ role_id: 'viewer', name: 'Viewer' }] } } };
    const result = await handler(config.url || '', config);
    if (result && typeof result === 'object' && 'reject' in result) throw { config, ...(result as { reject: object }).reject };
    return { config, status: 200, statusText: 'OK', headers: {}, data: { data: result } };
  };
};
it('focuses invalid fields in displayed order: person, role, then reason', async () => {
  serve();
  render(<GrantDialog onClose={vi.fn()} onGranted={vi.fn()} onAuthorizationChanged={vi.fn()} />);
  await screen.findByRole('option', { name: 'Viewer' });
  fireEvent.click(screen.getByRole('button', { name: 'Grant platform role' }));
  expect(screen.getByLabelText('Person')).toHaveFocus();
  expect(screen.getByLabelText('Person')).toHaveAttribute('aria-invalid', 'true');
  expect(screen.getByRole('alert')).toHaveTextContent('Choose a person from the search results, or paste their user ID.');
  fireEvent.change(screen.getByLabelText('Person'), { target: { value: id } });
  expect(screen.getByText(`Using user ID ${id}.`)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Grant platform role' }));
  expect(screen.getByLabelText('Platform role')).toHaveFocus();
  fireEvent.change(screen.getByLabelText('Platform role'), { target: { value: 'viewer' } });
  fireEvent.click(screen.getByRole('button', { name: 'Grant platform role' }));
  await waitFor(() => expect(screen.getByLabelText('Reason')).toHaveFocus());
});
it('finds a person by email, refuses unavailable accounts and grants with their user ID', async () => {
  let granted: unknown;
  serve((url, config) => {
    if (url === '/platform/users') {
      expect(config.params).toMatchObject({ search: 'ada', limit: 8 });
      return { users: [
        { user_id: id, email: 'ada@binaryframe.test', first_name: 'Ada', last_name: 'Eze', is_active: true, is_verified: true },
        { user_id: 'b0000000-0000-4000-8000-000000000000', email: 'ada.old@binaryframe.test', is_active: false, is_verified: true },
      ] };
    }
    if (url === '/platform/grants') { granted = JSON.parse(config.data || '{}'); return { grant: { grant_id: 'g1' } }; }
    throw new Error(`Unexpected ${url}`);
  });
  const onGranted = vi.fn();
  render(<GrantDialog onClose={vi.fn()} onGranted={onGranted} onAuthorizationChanged={vi.fn()} />);
  await screen.findByRole('option', { name: 'Viewer' });
  fireEvent.change(screen.getByLabelText('Person'), { target: { value: 'ada' } });
  const listbox = await screen.findByRole('listbox', { name: 'Matching people' });
  const suspended = screen.getByRole('option', { name: /ada\.old@binaryframe\.test/ });
  expect(suspended).toHaveAttribute('aria-disabled', 'true');
  expect(suspended).toHaveTextContent('Suspended');
  fireEvent.click(suspended);
  expect(listbox).toBeInTheDocument();
  fireEvent.click(screen.getByRole('option', { name: /Ada Eze/ }));
  expect(screen.getByText('ada@binaryframe.test')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Change person' })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Platform role'), { target: { value: 'viewer' } });
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Audit access' } });
  fireEvent.click(screen.getByRole('button', { name: 'Grant platform role' }));
  await waitFor(() => expect(onGranted).toHaveBeenCalled());
  expect(granted).toEqual({ user_id: id, role_id: 'viewer', reason: 'Audit access' });
});
it('explains a rejected identifier instead of showing the raw code', async () => {
  serve(url => { if (url === '/platform/grants') return { reject: { response: { status: 400, data: { success: false, code: 'INVALID_IDENTIFIER', message: 'INVALID_IDENTIFIER' } } } }; return {}; });
  render(<GrantDialog onClose={vi.fn()} onGranted={vi.fn()} onAuthorizationChanged={vi.fn()} />);
  await screen.findByRole('option', { name: 'Viewer' });
  fireEvent.change(screen.getByLabelText('Person'), { target: { value: id } });
  fireEvent.change(screen.getByLabelText('Platform role'), { target: { value: 'viewer' } });
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Audit access' } });
  fireEvent.click(screen.getByRole('button', { name: 'Grant platform role' }));
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent("That ID isn't valid."));
  expect(screen.getByRole('alert')).not.toHaveTextContent('INVALID_IDENTIFIER');
});
