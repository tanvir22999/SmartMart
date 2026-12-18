const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/**
 * Remove EXIF/GPS, XMP, text and timestamp metadata from uploaded profile
 * images without trusting client-side re-encoding. Image pixel data is kept.
 */
export function stripImageMetadata(data: Buffer, mime: string): Buffer {
  switch (mime) {
    case 'image/jpeg':
      return stripJpegMetadata(data);
    case 'image/png':
      return stripPngMetadata(data);
    case 'image/webp':
      return stripWebpMetadata(data);
    default:
      throw new Error('Unsupported image format.');
  }
}

function stripJpegMetadata(data: Buffer): Buffer {
  if (data.length < 4 || data[0] !== 0xff || data[1] !== 0xd8) {
    throw new Error('Invalid JPEG image.');
  }

  const chunks: Buffer[] = [data.subarray(0, 2)];
  let offset = 2;
  while (offset < data.length) {
    const markerStart = offset;
    if (data[offset] !== 0xff) throw new Error('Invalid JPEG segment.');
    while (offset < data.length && data[offset] === 0xff) offset += 1;
    if (offset >= data.length) throw new Error('Truncated JPEG marker.');

    const marker = data[offset++];
    if (marker === 0xda || marker === 0xd9) {
      chunks.push(data.subarray(markerStart));
      break;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      chunks.push(data.subarray(markerStart, offset));
      continue;
    }
    if (offset + 2 > data.length) throw new Error('Truncated JPEG segment length.');
    const segmentLength = data.readUInt16BE(offset);
    if (segmentLength < 2 || offset + segmentLength > data.length) {
      throw new Error('Invalid JPEG segment length.');
    }
    const end = offset + segmentLength;
    // APP1 carries EXIF/XMP; APP13 commonly carries IPTC location metadata;
    // COM is user-supplied metadata. Remove all three classes.
    if (marker !== 0xe1 && marker !== 0xed && marker !== 0xfe) {
      chunks.push(data.subarray(markerStart, end));
    }
    offset = end;
  }
  return Buffer.concat(chunks);
}

function stripPngMetadata(data: Buffer): Buffer {
  if (data.length < PNG_SIGNATURE.length || !data.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error('Invalid PNG image.');
  }

  const chunks: Buffer[] = [data.subarray(0, 8)];
  let offset = 8;
  let foundEnd = false;
  while (offset + 12 <= data.length) {
    const length = data.readUInt32BE(offset);
    const end = offset + 12 + length;
    if (end > data.length) throw new Error('Invalid PNG chunk length.');
    const type = data.toString('ascii', offset + 4, offset + 8);
    if (!['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME'].includes(type)) {
      chunks.push(data.subarray(offset, end));
    }
    offset = end;
    if (type === 'IEND') {
      foundEnd = true;
      break;
    }
  }
  if (!foundEnd) throw new Error('PNG end chunk is missing.');
  return Buffer.concat(chunks);
}

function stripWebpMetadata(data: Buffer): Buffer {
  if (
    data.length < 12 ||
    data.toString('ascii', 0, 4) !== 'RIFF' ||
    data.readUInt32LE(4) !== data.length - 8 ||
    data.toString('ascii', 8, 12) !== 'WEBP'
  ) {
    throw new Error('Invalid WebP image.');
  }

  const chunks: Buffer[] = [data.subarray(8, 12)];
  let offset = 12;
  while (offset + 8 <= data.length) {
    const type = data.toString('ascii', offset, offset + 4);
    const length = data.readUInt32LE(offset + 4);
    const paddedLength = length + (length % 2);
    const end = offset + 8 + paddedLength;
    if (end > data.length) throw new Error('Invalid WebP chunk length.');
    if (type !== 'EXIF' && type !== 'XMP ') {
      const chunk = Buffer.from(data.subarray(offset, end));
      if (type === 'VP8X') {
        // VP8X flags: EXIF is bit 3 and XMP is bit 2. Clear both after
        // removing their chunks so the RIFF feature flags remain consistent.
        if (length < 10) throw new Error('Invalid WebP extended header.');
        chunk[8] &= ~0x0c;
      }
      chunks.push(chunk);
    }
    offset = end;
  }
  if (offset !== data.length) throw new Error('Truncated WebP chunk.');
  const result = Buffer.concat(chunks);
  const riff = Buffer.alloc(8);
  riff.write('RIFF', 0, 'ascii');
  riff.writeUInt32LE(result.length, 4);
  return Buffer.concat([riff, result]);
}
