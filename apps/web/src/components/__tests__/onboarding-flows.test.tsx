import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import enMessages from '../../../messages/en.json';
import bnMessages from '../../../messages/bn.json';
import { localeStore, tokenStore } from '../../lib/api-client';
import { RegisterForm, LoginForm } from '../auth/AuthForms';
import { BusinessRegistrationForm } from '../seller/BusinessRegistrationForm';
import { VerificationUploadForm } from '../seller/VerificationUploadForm';
import { VerificationReviewQueue } from '../admin/VerificationReviewQueue';

function mockJsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify({ data }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('SmartMart Onboarding & Verification UI Flows', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    tokenStore.set(null);
    localeStore.set('en');
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('submits registration with Accept-Language header', async () => {
    localeStore.set('bn');
    fetchMock.mockResolvedValueOnce(mockJsonResponse({ userId: 'u-101' }));

    render(<RegisterForm locale="bn" messages={bnMessages} />);

    fireEvent.change(screen.getByPlaceholderText(bnMessages.auth.name), {
      target: { value: 'Tanvir Ahmed' },
    });
    fireEvent.change(screen.getByPlaceholderText(bnMessages.auth.email), {
      target: { value: 'tanvir@example.com' },
    });
    fireEvent.change(screen.getByPlaceholderText(bnMessages.auth.phone), {
      target: { value: '+8801711000000' },
    });
    fireEvent.change(screen.getByPlaceholderText(bnMessages.auth.password), {
      target: { value: 'SecretPass123' },
    });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: bnMessages.common.submit }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/auth/register');
    expect((init?.headers as Headers).get('Accept-Language')).toBe('bn');
  });

  it('stores access token on login', async () => {
    fetchMock.mockResolvedValueOnce(mockJsonResponse({ accessToken: 'tok-abc' }));

    render(<LoginForm locale="en" messages={enMessages} />);

    fireEvent.change(screen.getByPlaceholderText(enMessages.auth.email), {
      target: { value: 'seller@example.com' },
    });
    fireEvent.change(screen.getByPlaceholderText(enMessages.auth.password), {
      target: { value: 'Pass1234' },
    });
    fireEvent.click(screen.getByRole('button', { name: enMessages.common.submit }));

    await waitFor(() => {
      expect(tokenStore.get()).toBe('tok-abc');
    });
  });

  it('submits business registration payload', async () => {
    fetchMock
      .mockResolvedValueOnce(
        mockJsonResponse([{ id: 'cat-1', nameEn: 'Electronics', nameBn: 'à¦‡à¦²à§‡à¦•à¦Ÿà§à¦°à¦¨à¦¿à¦•à§à¦¸' }]),
      )
      .mockResolvedValueOnce(mockJsonResponse({ id: 'biz-1', status: 'PENDING' }));

    render(<BusinessRegistrationForm locale="en" messages={enMessages} />);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    fireEvent.change(screen.getByPlaceholderText(enMessages.seller.ownerName), {
      target: { value: 'Md. Tanbir' },
    });
    fireEvent.change(screen.getByPlaceholderText(enMessages.seller.businessName), {
      target: { value: 'Tanbir Mart' },
    });
    fireEvent.change(screen.getByPlaceholderText(enMessages.seller.businessEmail), {
      target: { value: 'mart@example.com' },
    });
    fireEvent.change(screen.getByPlaceholderText(enMessages.seller.businessPhone), {
      target: { value: '+8801711111111' },
    });
    fireEvent.change(screen.getByPlaceholderText(enMessages.seller.addressLine), {
      target: { value: '12 Zindabazar' },
    });
    fireEvent.change(screen.getByPlaceholderText(enMessages.seller.district), {
      target: { value: 'Sylhet' },
    });
    fireEvent.change(screen.getByPlaceholderText(enMessages.seller.area), {
      target: { value: 'Zindabazar' },
    });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: enMessages.common.submit }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    const [url, init] = fetchMock.mock.calls[1];
    expect(String(url)).toContain('/seller/business');
    expect(init?.method).toBe('POST');
  });

  it('uploads verification document with Idempotency-Key', async () => {
    fetchMock.mockResolvedValueOnce(
      mockJsonResponse({ submissionId: 'sub-1', status: 'PENDING' }),
    );

    const { container } = render(
      <VerificationUploadForm locale="en" messages={enMessages} />,
    );

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const dummyFile = new File(['nid-content'], 'nid.png', { type: 'image/png' });
    Object.defineProperty(fileInput, 'files', {
      value: [dummyFile],
      configurable: true,
    });
    fireEvent.change(fileInput);
    fireEvent.submit(fileInput.closest('form')!);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/seller/verification/documents');
    expect((init?.headers as Headers).get('Idempotency-Key')).toBeTruthy();
  });

  it('approves a pending verification item in admin queue', async () => {
    fetchMock
      .mockResolvedValueOnce(
        mockJsonResponse([
          { id: 'ver-1', businessName: 'Sylhet Traders', ownerName: 'Karim' },
        ]),
      )
      .mockResolvedValueOnce(mockJsonResponse({ ok: true }));

    render(<VerificationReviewQueue locale="en" messages={enMessages} />);

    await waitFor(() => {
      expect(screen.getByText('Sylhet Traders')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    const [url, init] = fetchMock.mock.calls[1];
    expect(String(url)).toContain('/admin/verifications/ver-1/approve');
    expect(init?.method).toBe('POST');
  });
});

