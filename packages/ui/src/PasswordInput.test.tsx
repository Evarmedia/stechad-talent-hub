import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import PasswordInput from './PasswordInput';

describe('PasswordInput', () => {
  it('reveals and hides the value with an eye toggle that says its state', () => {
    render(<label>Password<PasswordInput id="pw" defaultValue="s3cret!" /></label>);
    const field = screen.getByLabelText('Password', { selector: 'input' });
    expect(field).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(field).toHaveAttribute('type', 'text');
    expect(field).toHaveValue('s3cret!');
    const hide = screen.getByRole('button', { name: 'Hide password' });
    expect(hide).toHaveAttribute('aria-pressed', 'true');
    expect(hide).toHaveAttribute('type', 'button');
    fireEvent.click(hide);
    expect(field).toHaveAttribute('type', 'password');
  });

  it('names the toggle after what the field holds and follows the field when disabled', () => {
    render(<PasswordInput id="codes" revealLabel="recovery codes" disabled />);
    expect(screen.getByRole('button', { name: 'Show recovery codes' })).toBeDisabled();
  });
});
