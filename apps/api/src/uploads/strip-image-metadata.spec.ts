import { stripImageMetadata } from './strip-image-metadata.js';

describe('stripImageMetadata', () => {
  it('removes JPEG EXIF, IPTC and comments while retaining image segments', () => {
    const segment = (marker: number, payload: Buffer) => {
      const length = Buffer.alloc(2);
      length.writeUInt16BE(payload.length + 2);
      return Buffer.concat([Buffer.from([0xff, marker]), length, payload]);
    };
    const input = Buffer.concat([
      Buffer.from([0xff, 0xd8]),
      segment(0xe1, Buffer.from('Exif\0\0GPS')),
      segment(0xed, Buffer.from('IPTC')),
      segment(0xfe, Buffer.from('comment')),
      segment(0xe0, Buffer.from('JFIF')),
      Buffer.from([0xff, 0xda, 0x00, 0x02, 0x01, 0xff, 0xd9]),
    ]);
    const output = stripImageMetadata(input, 'image/jpeg');
    expect(output.includes(Buffer.from('GPS'))).toBe(false);
    expect(output.includes(Buffer.from('IPTC'))).toBe(false);
    expect(output.includes(Buffer.from('comment'))).toBe(false);
    expect(output.includes(Buffer.from('JFIF'))).toBe(true);
  });

  it('removes PNG EXIF and text chunks but keeps image data and IEND', () => {
    const chunk = (type: string, body: string) => {
      const data = Buffer.from(body);
      const header = Buffer.alloc(4);
      header.writeUInt32BE(data.length);
      return Buffer.concat([header, Buffer.from(type), data, Buffer.alloc(4)]);
    };
    const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const output = stripImageMetadata(Buffer.concat([
      signature, chunk('eXIf', 'GPS'), chunk('tEXt', 'Location'), chunk('IDAT', 'pixels'), chunk('IEND', ''),
    ]), 'image/png');
    expect(output.includes(Buffer.from('GPS'))).toBe(false);
    expect(output.includes(Buffer.from('Location'))).toBe(false);
    expect(output.includes(Buffer.from('pixels'))).toBe(true);
    expect(output.includes(Buffer.from('IEND'))).toBe(true);
  });

  it('removes WebP EXIF and XMP chunks and updates the RIFF length', () => {
    const chunk = (type: string, body: string) => {
      const data = Buffer.from(body);
      const header = Buffer.alloc(8);
      header.write(type, 0, 'ascii');
      header.writeUInt32LE(data.length, 4);
      return Buffer.concat([header, data, data.length % 2 ? Buffer.alloc(1) : Buffer.alloc(0)]);
    };
    const body = Buffer.concat([
      Buffer.from('WEBP'), chunk('EXIF', 'GPS'), chunk('XMP ', 'Location'), chunk('VP8 ', 'pixels'),
    ]);
    const header = Buffer.alloc(8);
    header.write('RIFF', 0, 'ascii');
    header.writeUInt32LE(body.length, 4);
    const output = stripImageMetadata(Buffer.concat([header, body]), 'image/webp');
    expect(output.includes(Buffer.from('GPS'))).toBe(false);
    expect(output.includes(Buffer.from('Location'))).toBe(false);
    expect(output.includes(Buffer.from('pixels'))).toBe(true);
    expect(output.readUInt32LE(4)).toBe(output.length - 8);
  });

  it('rejects malformed image content', () => {
    expect(() => stripImageMetadata(Buffer.from('not an image'), 'image/jpeg')).toThrow();
  });
});
