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
    screen.getAllByRole('checkbox').forEach((checkbox) => fireEvent.click(checkbox));
    fireEvent.click(screen.getByRole('button', { name: bnMessages.common.submit }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/auth/register');
    expect((init?.headers as Headers).get('Accept-Language')).toBe('bn');
  });

  it('requires age, terms and privacy consent independently', async () => {
    fetchMock.mockResolvedValueOnce(mockJsonResponse({ userId: 'u-consent' }));
    render(<RegisterForm locale="en" messages={enMessages} />);

    fireEvent.change(screen.getByPlaceholderText(enMessages.auth.name), { target: { value: 'Test User' } });
    fireEvent.change(screen.getByPlaceholderText(enMessages.auth.email), { target: { value: 'consent@example.com' } });
    fireEvent.change(screen.getByPlaceholderText(enMessages.auth.phone), { target: { value: '+8801711000002' } });
    fireEvent.change(screen.getByPlaceholderText(enMessages.auth.password), { target: { value: 'StrongUniquePass!42' } });

    const consents = screen.getAllByRole('checkbox');
    fireEvent.click(consents[0]);
    fireEvent.click(consents[1]);
    fireEvent.click(screen.getByRole('button', { name: enMessages.common.submit }));

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.click(consents[2]);
    fireEvent.click(screen.getByRole('button', { name: enMessages.common.submit }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(body).toMatchObject({
      ageConfirmed: true,
      acceptedTerms: true,
      acceptedPrivacy: true,
    });
  });

  it('warns when registration OTP delivery is unavailable', async () => {
    fetchMock.mockResolvedValueOnce(mockJsonResponse({
      userId: 'u-102',
      emailDeliveryStatus: 'FAILED',
      phoneDeliveryStatus: 'NOT_CONFIGURED',
    }));

    render(<RegisterForm locale="en" messages={enMessages} />);
    fireEvent.change(screen.getByPlaceholderText(enMessages.auth.name), { target: { value: 'Test User' } });
    fireEvent.change(screen.getByPlaceholderText(enMessages.auth.email), { target: { value: 'test@example.com' } });
    fireEvent.change(screen.getByPlaceholderText(enMessages.auth.phone), { target: { value: '+8801711000001' } });
    fireEvent.change(screen.getByPlaceholderText(enMessages.auth.password), { target: { value: 'SecretPass123' } });
    screen.getAllByRole('checkbox').forEach((checkbox) => fireEvent.click(checkbox));
    fireEvent.click(screen.getByRole('button', { name: enMessages.common.submit }));

    const warning = await screen.findByRole('alert');
    expect(warning.textContent).toContain('Email OTP could not be delivered');
    expect(warning.textContent).toContain('Phone OTP SMS delivery is not configured');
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
        mockJsonResponse([{
          id: 'cat-1',
          nameEn: 'Electronics',
          nameBn: 'ইলেকট্রনিক্স',
          children: [{ id: 'cat-2', nameEn: 'Phones', nameBn: 'ফোন', children: [] }],
        }]),
      )
      .mockResolvedValueOnce(mockJsonResponse({ id: 'biz-1', status: 'PENDING' }));

    render(<BusinessRegistrationForm locale="en" messages={enMessages} />);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByRole('option', { name: '— Phones' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText(enMessages.seller.category), { target: { value: 'cat-2' } });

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
    fireEvent.change(screen.getByPlaceholderText('Latitude'), {
      target: { value: '24.8949' },
    });
    fireEvent.change(screen.getByPlaceholderText('Longitude'), {
      target: { value: '91.8687' },
    });
    screen.getAllByRole('checkbox').forEach((checkbox) => fireEvent.click(checkbox));
    fireEvent.click(screen.getByRole('button', { name: enMessages.common.submit }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    const [url, init] = fetchMock.mock.calls[1];
    expect(String(url)).toContain('/seller/business');
    expect(init?.method).toBe('POST');
    const payload = JSON.parse(String(init?.body));
    expect(payload.latitude).toBe(24.8949);
    expect(payload.longitude).toBe(91.8687);
    expect(payload.categoryId).toBe('cat-2');
  });

  it('uploads three private files, then submits the verification', async () => {
    let n = 0;
    fetchMock.mockImplementation(async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url);
      if (u.endsWith('/uploads') && init?.method === 'POST') {
        n += 1;
        return mockJsonResponse({ fileId: `file-${n}` });
      }
      if (u.includes('/uploads/') && init?.method === 'PUT') {
        return mockJsonResponse({ status: 'UPLOADED' });
      }
      return mockJsonResponse({ id: 'ver-1', status: 'PENDING' });
    });

    const { container } = render(
      <VerificationUploadForm locale="en" messages={enMessages} />,
    );

    fireEvent.change(container.querySelector('input[type="text"]')!, {
      target: { value: 'TL-123' },
    });
    const inputs = container.querySelectorAll<HTMLInputElement>('input[type="file"]');
    Array.from(inputs).slice(0, 3).forEach((input, index) => {
      const file = new File(['content'], `doc${index}.png`, { type: 'image/png' });
      Object.defineProperty(input, 'files', { value: [file], configurable: true });
      fireEvent.change(input);
    });
    expect(await screen.findByText('Selected file: doc0.png')).toBeTruthy();
    fireEvent.submit(container.querySelector('form')!);

    await waitFor(() => {
      const last = fetchMock.mock.calls.at(-1)!;
      expect(String(last[0])).toContain('/seller/verification');
      expect(last[1]?.method).toBe('POST');
    });

    const puts = fetchMock.mock.calls.filter(([, init]) => init?.method === 'PUT');
    expect(puts).toHaveLength(3);
    expect((puts[0][1]?.headers as Headers).get('Content-Type')).toBe('image/png');
    const body = JSON.parse(String(fetchMock.mock.calls.at(-1)![1]?.body));
    expect(body.tradeLicenceNo).toBe('TL-123');
    expect(body.documents.map((d: { type: string }) => d.type)).toEqual([
      'TRADE_LICENCE',
      'OWNER_NID',
      'SHOP_PHOTO',
    ]);
    expect(await screen.findByText(/pending verification review/i)).toBeTruthy();
  });

  it('rejects verification files larger than 5 MB before upload', async () => {
    const { container } = render(
      <VerificationUploadForm locale="en" messages={enMessages} />,
    );
    const input = container.querySelectorAll<HTMLInputElement>('input[type="file"]')[0];
    const oversized = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'oversized.png', {
      type: 'image/png',
    });
    Object.defineProperty(input, 'files', { value: [oversized], configurable: true });
    fireEvent.change(input);
    expect((await screen.findByRole('alert')).textContent).toContain('5 MB');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refuses to submit without all required files', async () => {
    const { container } = render(
      <VerificationUploadForm locale="en" messages={enMessages} />,
    );
    fireEvent.change(container.querySelector('input[type="text"]')!, {
      target: { value: 'TL-123' },
    });
    fireEvent.submit(container.querySelector('form')!);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('approves a pending verification through the decision endpoint', async () => {
    fetchMock
      .mockResolvedValueOnce(
        mockJsonResponse({
          items: [
            {
              id: 'ver-1',
              createdAt: '2026-12-16T00:00:00Z',
              seller: { businessName: 'Sylhet Traders', nameFlagged: false },
            },
          ],
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse({
          documents: [{ id: 'doc-1', type: 'TRADE_LICENCE' }],
          seller: { ownerName: 'Karim' },
        }),
      )
      .mockResolvedValueOnce(mockJsonResponse({ id: 'ver-1', status: 'APPROVED' }));

    render(<VerificationReviewQueue locale="en" messages={enMessages} />);

    await waitFor(() => {
      expect(screen.getByText('Sylhet Traders')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    const [url, init] = fetchMock.mock.calls[2];
    expect(String(url)).toContain('/admin/verifications/ver-1/decision');
    expect(JSON.parse(String(init?.body))).toEqual({ decision: 'APPROVE' });
  });
});
