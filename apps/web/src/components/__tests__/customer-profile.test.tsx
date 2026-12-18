import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CustomerProfile } from '../customer/CustomerProfile';
import { LocaleProvider } from '../i18n/LocaleProvider';
import { tokenStore } from '../../lib/api-client';

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: React.ReactNode;
    className?: string;
  }) => <a href={href} className={className}>{children}</a>,
}));

describe('Customer profile (FR-CUS-004)', () => {
  const fetchMock = vi.fn<typeof fetch>();
  beforeEach(() => {
    tokenStore.set('test-access');
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('loads the signed-in customer profile', async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({
      id: 'customer-1',
      name: 'Test Customer',
      email: 'customer@example.com',
      phone: '+8801712345678',
      pendingEmail: null,
      pendingPhone: null,
      language: 'bn',
      avatarFileId: null,
      avatarUrl: null,
      emailVerifiedAt: '2026-12-01T00:00:00.000Z',
      phoneVerifiedAt: null,
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    render(<LocaleProvider initialLocale="bn"><CustomerProfile /></LocaleProvider>);
    expect(await screen.findByDisplayValue('Test Customer')).toBeTruthy();
    expect(fetchMock.mock.calls[0][0]).toContain('/customer/profile');
  });
});
