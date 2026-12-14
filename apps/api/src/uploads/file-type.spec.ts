import { detectMime } from './file-type.js';

describe('detectMime', () => {
  it('recognises files by content', () => {
    expect(detectMime(Buffer.from('%PDF-1.7 test'))).toBe('application/pdf');
    expect(detectMime(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    expect(detectMime(Buffer.from('RIFF0000WEBPVP8 '))).toBe('image/webp');
  });

  it('rejects other content and truncated headers', () => {
    expect(detectMime(Buffer.from('<script>alert(1)</script>'))).toBeNull();
    expect(detectMime(Buffer.from('RIFF'))).toBeNull();
    expect(detectMime(Buffer.alloc(0))).toBeNull();
  });
});
