import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CustomerAddresses } from '../customer/CustomerAddresses';
import { LocaleProvider } from '../i18n/LocaleProvider';
import { tokenStore } from '../../lib/api-client';

describe('Customer delivery addresses (FR-CUS-005)', () => {
  const fetchMock = vi.fn<typeof fetch>();
  beforeEach(() => {
    tokenStore.set('test-access');
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('renders the signed-in customer address and default state', async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({
      items: [{
        id: 'address-1', label: 'Home', recipient: 'Test Customer',
        phone: '+8801712345678', district: 'Sylhet', area: 'Zindabazar',
        line: 'House 10, Road 2', lat: 24.8949, lng: 91.8687, isDefault: true,
        createdAt: '2026-12-18T10:00:00.000Z', updatedAt: '2026-12-18T10:00:00.000Z',
      }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    render(<LocaleProvider initialLocale="en"><CustomerAddresses /></LocaleProvider>);
    expect(await screen.findByText('Test Customer · +8801712345678')).toBeTruthy();
    expect(screen.getByText('Default')).toBeTruthy();
    expect(fetchMock.mock.calls[0][0]).toContain('/me/addresses');
  });
});
