import { afterEach, describe, expect, it, vi } from 'vitest';
import { EmailOtpService } from './email-otp.service.js';

describe('password emails', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.RESEND_API_KEY;
  });

  it('send real line breaks, never a literal backslash-n', async () => {
    process.env.RESEND_API_KEY = 'test-key';
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);
    const service = new EmailOtpService();
    await service.sendPasswordResetEmail({ to: 'a@example.test', name: 'Ana', otp: '123456', expiresInMinutes: 15 });
    await service.sendPasswordChangedNotice({ to: 'a@example.test', name: 'Ana', how: 'reset' });
    for (const call of fetchMock.mock.calls) {
      const { text } = JSON.parse(call[1].body as string);
      expect(text).not.toContain('\\n');
      expect(text.split('\n').length).toBeGreaterThan(3);
    }
    expect(JSON.parse(fetchMock.mock.calls[0][1].body as string).text).toContain('123456');
  });
});
