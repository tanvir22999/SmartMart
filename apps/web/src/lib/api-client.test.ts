import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiRequest, tokenStore } from './api-client';

const originalLocksDescriptor = Object.getOwnPropertyDescriptor(navigator, 'locks');

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

afterEach(() => {
  tokenStore.set(null);
  window.localStorage.clear();
  vi.unstubAllGlobals();
  if (originalLocksDescriptor) Object.defineProperty(navigator, 'locks', originalLocksDescriptor);
  else Reflect.deleteProperty(navigator, 'locks');
});

describe('apiRequest token refresh coordination', () => {
  it('shares one refresh request across concurrent 401 responses in a tab', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/auth/refresh')) {
        return json({ data: { accessToken: 'new-access-token' } });
      }
      const headers = new Headers(init?.headers);
      if (headers.get('Authorization') === 'Bearer old-access-token') {
        return json({ message: 'Unauthorized' }, 401);
      }
      return json({ data: { ok: true } });
    });
    vi.stubGlobal('fetch', fetchMock);
    tokenStore.set('old-access-token');

    const results = await Promise.all([
      apiRequest<{ ok: boolean }>('/resource'),
      apiRequest<{ ok: boolean }>('/resource'),
    ]);

    expect(results).toEqual([{ ok: true }, { ok: true }]);
    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/auth/refresh'))).toHaveLength(1);
  });

  it('serializes refresh with the Web Lock and keeps access tokens out of localStorage', async () => {
    const requestLock = vi.fn(async (_name: string, callback: () => Promise<boolean>) => callback());
    Object.defineProperty(navigator, 'locks', {
      configurable: true,
      value: { request: requestLock },
    });
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/auth/refresh')) {
        return json({ data: { accessToken: 'new-access-token' } });
      }
      const headers = new Headers(init?.headers);
      if (headers.get('Authorization') === 'Bearer old-access-token') {
        return json({ message: 'Unauthorized' }, 401);
      }
      return json({ data: { ok: true } });
    });
    vi.stubGlobal('fetch', fetchMock);
    tokenStore.set('old-access-token');

    expect(window.localStorage.getItem('sm_access')).toBeNull();
    expect(window.localStorage.getItem('sm_refresh')).toBeNull();
    await expect(apiRequest<{ ok: boolean }>('/resource')).resolves.toEqual({ ok: true });

    expect(requestLock).toHaveBeenCalledWith('smartmart-auth-refresh', expect.any(Function));
    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/auth/refresh'))).toHaveLength(1);
    expect(tokenStore.get()).toBe('new-access-token');
    expect(window.localStorage.getItem('sm_access')).toBeNull();
  });
  it('clears legacy persisted access tokens when the client module loads', async () => {
    window.localStorage.setItem('sm_access', 'legacy-access-token');
    window.localStorage.setItem('sm_refresh', 'legacy-refresh-token');
    vi.resetModules();
    await import('./api-client');
    expect(window.localStorage.getItem('sm_access')).toBeNull();
  });

});
