import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const ok = (data: unknown, status = 200) =>
  new Response(JSON.stringify({ data }), { status, headers: { 'Content-Type': 'application/json' } });
const fail = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

async function load(apiUrl?: string) {
  vi.resetModules();
  if (apiUrl === undefined) delete process.env.NEXT_PUBLIC_API_URL;
  else process.env.NEXT_PUBLIC_API_URL = apiUrl;
  return import('../api-client');
}

describe('api client', () => {
  const fetchMock = vi.fn<typeof fetch>();
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.NEXT_PUBLIC_API_URL;
  });

  it('refreshes once when several requests get 401 together, then retries them all', async () => {
    const { apiRequest, tokenStore } = await load();
    tokenStore.set('old');
    let refreshes = 0;
    fetchMock.mockImplementation(async (url, init) => {
      const auth = new Headers(init?.headers).get('Authorization');
      if (String(url).endsWith('/auth/refresh')) {
        refreshes += 1;
        expect(init?.credentials).toBe('include');
        await new Promise((r) => setTimeout(r, 20));
        return ok({ accessToken: 'new' });
      }
      return auth === 'Bearer new' ? ok({ path: String(url) }) : fail({ message: 'expired' }, 401);
    });

    const results = await Promise.all(['/a', '/b', '/c', '/d', '/e'].map((p) => apiRequest<{ path: string }>(p)));
    expect(results).toHaveLength(5);
    expect(refreshes).toBe(1);
    expect(tokenStore.get()).toBe('new');
  });

  it('starts a new refresh for a later expiry instead of reusing a finished one', async () => {
    const { apiRequest, tokenStore } = await load();
    tokenStore.set('old');
    let refreshes = 0;
    fetchMock.mockImplementation(async (url, init) => {
      if (String(url).endsWith('/auth/refresh')) { refreshes += 1; return ok({ accessToken: `t${refreshes}` }); }
      return new Headers(init?.headers).get('Authorization') === `Bearer t${refreshes}` && refreshes > 0
        ? ok({}) : fail({ message: 'expired' }, 401);
    });
    await apiRequest('/x');
    tokenStore.set('stale-again');
    await apiRequest('/y');
    expect(refreshes).toBe(2);
  });

  it('fails every waiting request with the 401 and clears the token when refresh is refused', async () => {
    const { apiRequest, tokenStore, ApiError } = await load();
    tokenStore.set('old');
    let refreshes = 0;
    fetchMock.mockImplementation(async (url) => {
      if (String(url).endsWith('/auth/refresh')) { refreshes += 1; return fail({ message: 'no' }, 401); }
      return fail({ message: 'expired' }, 401);
    });
    const settled = await Promise.allSettled([apiRequest('/a'), apiRequest('/b'), apiRequest('/c')]);
    expect(refreshes).toBe(1);
    for (const r of settled) {
      expect(r.status).toBe('rejected');
      expect((r as PromiseRejectedResult).reason).toBeInstanceOf(ApiError);
      expect((r as PromiseRejectedResult).reason.status).toBe(401);
    }
    expect(tokenStore.get()).toBeNull();
  });

  it('does not try to refresh when asked to skip it (login and refresh calls)', async () => {
    const { apiRequest, ApiError } = await load();
    fetchMock.mockResolvedValue(fail({ message: 'Wrong password' }, 401));
    await expect(apiRequest('/auth/login', { method: 'POST', body: {}, skipAuthRefresh: true })).rejects.toBeInstanceOf(ApiError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('joins validation message arrays into one readable message', async () => {
    const { apiRequest } = await load();
    fetchMock.mockResolvedValueOnce(fail({ message: ['name must not be empty', 'price must be positive'] }, 400));
    await expect(apiRequest('/x')).rejects.toMatchObject({ message: 'name must not be empty, price must be positive' });
  });
});
