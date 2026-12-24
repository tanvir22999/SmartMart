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
  describe('API base URL', () => {
    it.each([
      [undefined, '/api/v1/customer/profile'],
      ['', '/api/v1/customer/profile'],
      ['   ', '/api/v1/customer/profile'],
      ['/api/v1', '/api/v1/customer/profile'],
      ['/api/v1/', '/api/v1/customer/profile'],
      ['https://api.example.test/api/v1', 'https://api.example.test/api/v1/customer/profile'],
      ['https://api.example.test/api/v1///', 'https://api.example.test/api/v1/customer/profile'],
    ])('NEXT_PUBLIC_API_URL=%j requests %s', async (configured, expected) => {
      const { apiRequest } = await load(configured);
      fetchMock.mockResolvedValueOnce(ok({}));
      await apiRequest('/customer/profile');
      expect(fetchMock.mock.calls[0][0]).toBe(expected);
    });

    it('sends credentials: include on normal and refresh requests', async () => {
      const { apiRequest, tokenStore } = await load();
      tokenStore.set('old');
      fetchMock.mockImplementation(async (url, init) => {
        expect(init?.credentials).toBe('include');
        if (String(url).endsWith('/auth/refresh')) return ok({ accessToken: 'new' });
        return new Headers(init?.headers).get('Authorization') === 'Bearer new' ? ok({}) : fail({ message: 'expired' }, 401);
      });
      await apiRequest('/customer/profile');
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });
  });

  describe('error messages', () => {
    const html404 = () => new Response('<html>Not Found</html>', { status: 404, headers: { 'Content-Type': 'text/html' } });

    it('names the method and path when the server gives no message (default GET)', async () => {
      const { apiRequest } = await load();
      fetchMock.mockResolvedValueOnce(html404());
      await expect(apiRequest('/customer/profile')).rejects.toMatchObject({
        status: 404,
        message: 'Request failed (404) [GET /customer/profile]',
      });
    });

    it.each([
      ['POST', 'POST'],
      ['patch', 'PATCH'],
      ['PUT', 'PUT'],
    ])('uses the real request method (%s)', async (method, shown) => {
      const { apiRequest } = await load();
      fetchMock.mockResolvedValueOnce(fail({}, 502));
      await expect(apiRequest('/uploads/abc/content', { method, body: {} })).rejects.toMatchObject({
        message: `Request failed (502) [${shown} /uploads/abc/content]`,
      });
    });

    it('keeps the server message, code, details and body request id instead of the fallback', async () => {
      const { apiRequest } = await load();
      fetchMock.mockResolvedValueOnce(
        fail({ error: { code: 'PHONE_INVALID', message: 'Enter a valid Bangladesh mobile number.', details: [{ field: 'phone' }] }, requestId: 'req-body' }, 400),
      );
      await expect(apiRequest('/customer/profile/contact-change', { method: 'POST', body: {} })).rejects.toMatchObject({
        status: 400,
        code: 'PHONE_INVALID',
        message: 'Enter a valid Bangladesh mobile number.',
        details: [{ field: 'phone' }],
        requestId: 'req-body',
      });
    });

    it('falls back to the x-request-id header when the body has none', async () => {
      const { apiRequest } = await load();
      fetchMock.mockResolvedValueOnce(
        new Response('<html/>', { status: 500, headers: { 'x-request-id': 'req-header' } }),
      );
      await expect(apiRequest('/x')).rejects.toMatchObject({ requestId: 'req-header' });
    });
  });

  describe('request bodies', () => {
    it('sends JSON with a JSON content type', async () => {
      const { apiRequest } = await load();
      fetchMock.mockResolvedValueOnce(ok({}));
      await apiRequest('/customer/profile', { method: 'PATCH', body: { name: 'Rahim' } });
      const init = fetchMock.mock.calls[0][1]!;
      expect(init.body).toBe(JSON.stringify({ name: 'Rahim' }));
      expect(new Headers(init.headers).get('Content-Type')).toBe('application/json');
    });

    it('sends a Blob untouched with its own content type (avatar upload)', async () => {
      const { apiRequest } = await load();
      fetchMock.mockResolvedValueOnce(ok({}));
      const avatar = new Blob(['x'], { type: 'image/png' });
      await apiRequest('/uploads/id/content', { method: 'PUT', body: avatar });
      const init = fetchMock.mock.calls[0][1]!;
      expect(init.body).toBe(avatar);
      expect(new Headers(init.headers).get('Content-Type')).toBe('image/png');
    });

    it('lets the browser set the multipart boundary for FormData', async () => {
      const { apiRequest } = await load();
      fetchMock.mockResolvedValueOnce(ok({}));
      const form = new FormData();
      form.set('a', 'b');
      await apiRequest('/uploads', { method: 'POST', body: form });
      const init = fetchMock.mock.calls[0][1]!;
      expect(init.body).toBe(form);
      expect(new Headers(init.headers).has('Content-Type')).toBe(false);
    });
  });
});
