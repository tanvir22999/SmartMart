import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { CustomerProfile } from '../customer/CustomerProfile';
import { LocaleProvider } from '../i18n/LocaleProvider';
import { tokenStore } from '../../lib/api-client';

vi.mock('next/link', () => ({
  default: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) =>
    <a href={href} className={className}>{children}</a>,
}));

const profile = {
  id: 'customer-1', name: 'Test Customer', email: 'customer@example.com', phone: '+8801712345678',
  pendingEmail: null, pendingPhone: null, language: 'en', avatarFileId: null, avatarUrl: null,
  emailVerifiedAt: '2026-12-01T00:00:00.000Z', phoneVerifiedAt: '2026-12-01T00:00:00.000Z',
};
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const changeCalls = (fetchMock: ReturnType<typeof vi.fn>) =>
  fetchMock.mock.calls.filter(([url]) => String(url).includes('/customer/profile/contact-change'));

describe('Customer phone change UI (FR-CUS-004)', () => {
  const fetchMock = vi.fn<typeof fetch>();
  beforeEach(() => {
    tokenStore.set('test-access');
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockResolvedValueOnce(json(200, profile)); // initial profile load
  });
  afterEach(() => vi.unstubAllGlobals());

  async function open() {
    render(<LocaleProvider initialLocale="en"><CustomerProfile /></LocaleProvider>);
    await screen.findByDisplayValue('Test Customer');
    return screen.getByLabelText('New Bangladesh phone number') as HTMLInputElement;
  }
  const submitPhone = (input: HTMLInputElement) => fireEvent.submit(input.closest('form')!);

  it('sends only the trimmed phone, and shows success only after the backend confirms', async () => {
    let resolve!: (r: Response) => void;
    fetchMock.mockReturnValueOnce(new Promise<Response>((r) => { resolve = r; }));
    const input = await open();
    fireEvent.change(input, { target: { value: ' 01712345678 ' } });
    submitPhone(input);
    await waitFor(() => expect(changeCalls(fetchMock)).toHaveLength(1));
    const [, init] = changeCalls(fetchMock)[0]!;
    expect(JSON.parse(String(init?.body))).toEqual({ phone: '01712345678' });
    expect(screen.queryByRole('status')).toBeNull(); // nothing claimed before the response
    resolve(json(201, { purpose: 'PHONE_CHANGE', target: '+8801712345678', deliveryStatus: 'DEV_LOG_ONLY' }));
    expect((await screen.findByRole('status')).textContent).toContain('verification code was sent');
    expect(screen.getByText('+8801712345678')).toBeTruthy();
  });

  it('shows the backend 400 message and no success notice', async () => {
    fetchMock.mockResolvedValueOnce(json(400, { message: ['Enter a valid Bangladesh mobile number'] }));
    const input = await open();
    fireEvent.change(input, { target: { value: '01212345678' } });
    submitPhone(input);
    expect((await screen.findByRole('alert')).textContent).toContain('Enter a valid Bangladesh mobile number');
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByLabelText('6-digit verification code')).toBeNull();
  });

  it('sends one request for a double submit and disables the button while it is in flight', async () => {
    let resolve!: (r: Response) => void;
    fetchMock.mockReturnValueOnce(new Promise<Response>((r) => { resolve = r; }));
    const input = await open();
    fireEvent.change(input, { target: { value: '01712345678' } });
    submitPhone(input);
    submitPhone(input);
    await waitFor(() => expect(changeCalls(fetchMock).length).toBeGreaterThan(0));
    expect(changeCalls(fetchMock)).toHaveLength(1);
    const button = screen.getByRole('button', { name: /Sending/ }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    resolve(json(201, { purpose: 'PHONE_CHANGE', target: '+8801712345678', deliveryStatus: 'DEV_LOG_ONLY' }));
    await screen.findByRole('status');
    expect((screen.getByRole('button', { name: 'Request phone verification' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('blocks a malformed number in the browser using the same pattern as the address form', async () => {
    const input = await open();
    expect(input.pattern).toBe('(?:\\+8801[3-9][0-9]{8}|01[3-9][0-9]{8})');
    expect(input.title).toMatch(/01XXXXXXXXX/);
  });
});
