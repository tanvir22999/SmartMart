import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import enMessages from '../../../messages/en.json';
import { localeStore, tokenStore } from '../../lib/api-client';
import { LoginForm } from '../auth/AuthForms';
import { ForgotPasswordForm, AccountSecurity } from '../auth/PasswordRecovery';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('Password recovery and account security UI (FR-CUS-003)', () => {
  const fetchMock = vi.fn<typeof fetch>();
  beforeEach(() => {
    tokenStore.set('access');
    localeStore.set('en');
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  const bodyOf = (call: number) => JSON.parse(String(fetchMock.mock.calls[call][1]?.body));
  const urlOf = (call: number) => String(fetchMock.mock.calls[call][0]);

  it('links the sign-in form to password recovery', () => {
    render(<LoginForm locale="en" messages={enMessages} />);
    expect(screen.getByRole('link', { name: 'Forgot your password?' }).getAttribute('href')).toBe('/forgot-password');
  });

  it('requests a code, then resets with the code and a new password', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ message: 'ok', expiresInSeconds: 900 }))
      .mockResolvedValueOnce(json({ message: 'done' }));
    render(<ForgotPasswordForm locale="en" />);

    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'a@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send reset code' }));
    await screen.findByText(/valid for 15 minutes and works once/);
    expect(urlOf(0)).toMatch(/\/auth\/password\/forgot$/);
    expect(bodyOf(0)).toEqual({ identifier: 'a@example.com' });

    fireEvent.change(screen.getByLabelText('Reset code'), { target: { value: '123456' } });
    fireEvent.change(screen.getByLabelText(/^New password/), { target: { value: 'Brand-New-Pass-456' } });
    fireEvent.change(screen.getByLabelText('Repeat new password'), { target: { value: 'Brand-New-Pass-456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reset password' }));
    await screen.findByText(/all devices were signed out/);
    expect(urlOf(1)).toMatch(/\/auth\/password\/reset$/);
    expect(bodyOf(1)).toEqual({ identifier: 'a@example.com', code: '123456', newPassword: 'Brand-New-Pass-456' });
  });

  it('does not call the API when the two new passwords differ, and shows API errors', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ message: 'ok', expiresInSeconds: 900 }))
      .mockResolvedValueOnce(json({ message: 'The reset code is invalid or has expired.' }, 400));
    render(<ForgotPasswordForm locale="en" />);
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'a@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send reset code' }));
    await screen.findByLabelText('Reset code');

    fireEvent.change(screen.getByLabelText('Reset code'), { target: { value: '123456' } });
    fireEvent.change(screen.getByLabelText(/^New password/), { target: { value: 'Brand-New-Pass-456' } });
    fireEvent.change(screen.getByLabelText('Repeat new password'), { target: { value: 'different-pass-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reset password' }));
    expect((await screen.findByRole('alert')).textContent).toBe('The two passwords do not match.');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fireEvent.change(screen.getByLabelText('Repeat new password'), { target: { value: 'Brand-New-Pass-456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reset password' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('The reset code is invalid or has expired.'));
  });

  it('renders in Bangla', () => {
    render(<ForgotPasswordForm locale="bn" />);
    expect(screen.getByRole('heading').textContent).toBe('পাসওয়ার্ড ভুলে গেছেন?');
  });

  it('lists devices, marks the current one, and signs another one out', async () => {
    const sessions = (items: object[]) => json({ items });
    const base = { userAgent: 'Firefox', ipAddress: '1.2.3.4', createdAt: '2026-12-01T10:00:00Z', lastUsedAt: null };
    fetchMock
      .mockResolvedValueOnce(sessions([{ ...base, id: 's1', current: true }, { ...base, id: 's2', userAgent: 'Chrome', current: false }]))
      .mockResolvedValueOnce(json({ message: 'Session signed out.' }))
      .mockResolvedValueOnce(sessions([{ ...base, id: 's1', current: true }]));
    render(<AccountSecurity locale="en" />);

    await screen.findByText('Chrome');
    expect(screen.getByText(/This device/)).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Sign out' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(screen.queryByText('Chrome')).toBeNull());
    expect(urlOf(1)).toMatch(/\/auth\/sessions\/s2$/);
    expect(fetchMock.mock.calls[1][1]?.method).toBe('DELETE');
  });

  it('changes the password and reports how many other devices were signed out', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ items: [] }))
      .mockResolvedValueOnce(json({ message: 'ok', otherSessionsRevoked: 2 }))
      .mockResolvedValueOnce(json({ items: [] }));
    render(<AccountSecurity locale="en" />);
    await screen.findByText('No active sessions.');

    fireEvent.change(screen.getByLabelText('Current password'), { target: { value: 'Old-Password-123' } });
    fireEvent.change(screen.getByLabelText(/^New password/), { target: { value: 'Brand-New-Pass-456' } });
    fireEvent.change(screen.getByLabelText('Repeat new password'), { target: { value: 'Brand-New-Pass-456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Change password' }));
    await screen.findByText('Password changed. 2 other device(s) were signed out.');
    expect(bodyOf(1)).toEqual({ currentPassword: 'Old-Password-123', newPassword: 'Brand-New-Pass-456' });
    expect((screen.getByLabelText('Current password') as HTMLInputElement).value).toBe('');
  });

  it('shows the API message for a wrong current password without signing the user out', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ items: [] }))
      .mockResolvedValueOnce(json({ message: 'The current password is incorrect.' }, 400));
    render(<AccountSecurity locale="en" />);
    await screen.findByText('No active sessions.');
    fireEvent.change(screen.getByLabelText('Current password'), { target: { value: 'bad-password-1' } });
    fireEvent.change(screen.getByLabelText(/^New password/), { target: { value: 'Brand-New-Pass-456' } });
    fireEvent.change(screen.getByLabelText('Repeat new password'), { target: { value: 'Brand-New-Pass-456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Change password' }));
    expect((await screen.findByRole('alert')).textContent).toBe('The current password is incorrect.');
    expect(tokenStore.get()).toBe('access');
  });
});
