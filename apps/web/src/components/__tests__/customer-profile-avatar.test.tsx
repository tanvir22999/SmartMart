import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { CustomerProfile } from '../customer/CustomerProfile';
import { LocaleProvider } from '../i18n/LocaleProvider';
import { tokenStore } from '../../lib/api-client';

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));

const base = {
  id: 'customer-1', name: 'Test Customer', email: 'customer@example.com', phone: '+8801712345678',
  pendingEmail: null, pendingPhone: null, language: 'en', avatarFileId: null, avatarUrl: null,
  emailVerifiedAt: '2026-12-01T00:00:00.000Z', phoneVerifiedAt: '2026-12-01T00:00:00.000Z',
};
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const callsTo = (m: ReturnType<typeof vi.fn>, fragment: string, method: string) =>
  m.mock.calls.filter(([url, init]) => String(url).endsWith(fragment) && (init?.method ?? 'GET') === method);

describe('Customer avatar upload and removal (FR-CUS-004)', () => {
  const fetchMock = vi.fn<typeof fetch>();
  beforeEach(() => {
    tokenStore.set('test-access');
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  async function open(profile: Omit<typeof base, 'avatarFileId' | 'avatarUrl'> & { avatarFileId: string | null; avatarUrl: string | null } = base) {
    fetchMock.mockResolvedValueOnce(json(200, profile));
    render(<LocaleProvider initialLocale="en"><CustomerProfile /></LocaleProvider>);
    await screen.findByDisplayValue('Test Customer');
    return screen.getByLabelText(/Profile picture \(JPEG/) as HTMLInputElement;
  }
  const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));

  it('uploads metadata, then raw bytes with the file type, then links the file to the profile', async () => {
    const input = await open();
    const file = new File(['png-bytes'], 'me.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [file] } });
    fetchMock
      .mockResolvedValueOnce(json(201, { fileId: 'file-1' }))
      .mockResolvedValueOnce(json(200, { ok: true }))
      .mockResolvedValueOnce(json(200, { ...base, avatarFileId: 'file-1', avatarUrl: '/api/v1/files/avatar/tok' }));
    save();
    await screen.findByRole('status');

    const [meta] = callsTo(fetchMock, '/uploads', 'POST');
    expect(JSON.parse(String(meta![1]?.body))).toEqual({ mime: 'image/png', size: file.size });
    const [content] = callsTo(fetchMock, '/uploads/file-1/content', 'PUT');
    expect(content![1]?.body).toBe(file); // not JSON-serialised
    expect(new Headers(content![1]?.headers).get('Content-Type')).toBe('image/png');
    expect(content![1]?.credentials).toBe('include');
    const [patch] = callsTo(fetchMock, '/customer/profile', 'PATCH');
    expect(JSON.parse(String(patch![1]?.body))).toMatchObject({ avatarFileId: 'file-1' });
    expect((await screen.findByAltText('Profile picture')).getAttribute('src')).toBe('/api/v1/files/avatar/tok');
  });

  it('does not link an avatar when the byte upload fails', async () => {
    const input = await open();
    fireEvent.change(input, { target: { files: [new File(['x'], 'me.png', { type: 'image/png' })] } });
    fetchMock
      .mockResolvedValueOnce(json(201, { fileId: 'file-2' }))
      .mockResolvedValueOnce(json(400, { message: 'The file content does not match its type.' }));
    save();
    expect((await screen.findByRole('alert')).textContent).toContain('does not match its type');
    expect(callsTo(fetchMock, '/customer/profile', 'PATCH')).toHaveLength(0);
  });

  it('rejects a disallowed file type in the browser without any network call', async () => {
    const input = await open();
    fireEvent.change(input, { target: { files: [new File(['x'], 'a.gif', { type: 'image/gif' })] } });
    save();
    expect((await screen.findByRole('alert')).textContent).toMatch(/JPEG, PNG or WebP/);
    expect(fetchMock).toHaveBeenCalledTimes(1); // only the initial profile load
  });

  it('removes the current avatar by sending avatarFileId null', async () => {
    await open({ ...base, avatarFileId: 'file-1', avatarUrl: '/api/v1/files/avatar/tok' });
    fireEvent.click(screen.getByRole('button', { name: 'Remove picture' }));
    fetchMock.mockResolvedValueOnce(json(200, { ...base, avatarFileId: null, avatarUrl: null }));
    save();
    await waitFor(() => expect(callsTo(fetchMock, '/customer/profile', 'PATCH')).toHaveLength(1));
    expect(JSON.parse(String(callsTo(fetchMock, '/customer/profile', 'PATCH')[0]![1]?.body))).toMatchObject({ avatarFileId: null });
    await screen.findByRole('status');
    await waitFor(() => expect(screen.queryByAltText('Profile picture')).toBeNull());
  });
});
