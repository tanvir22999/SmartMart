import { Injectable } from '@nestjs/common';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto';
import { chmod, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { StorageProvider } from './storage.provider.js';

const ENCRYPTED_FILE_MAGIC = Buffer.from('SMF1');
const GCM_IV_BYTES = 12;
const GCM_TAG_BYTES = 16;

/**
 * Development/local storage with application-level AES-256-GCM encryption.
 * Production should use managed object storage with server-side encryption
 * (SRS NFR-SCAL-03); this adapter keeps the same private StorageProvider API.
 */
@Injectable()
export class LocalDiskStorage extends StorageProvider {
  constructor() {
    super();
    if (process.env.NODE_ENV === 'production') {
      throw new Error('LocalDiskStorage is development/test only; configure managed object storage for production.');
    }
  }

  private readonly root = resolve(process.env.STORAGE_DIR ?? '.storage');

  private path(key: string) {
    const full = resolve(this.root, key);
    if (!full.startsWith(this.root + sep)) {
      throw new Error('Invalid storage key.');
    }
    return full;
  }

  private encryptionKey(): Buffer {
    const configured = process.env.FILE_STORAGE_ENCRYPTION_KEY;
    if (!configured) {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('FILE_STORAGE_ENCRYPTION_KEY is required in production.');
      }
      // Local-only fallback. Never use this key for production data.
      return createHash('sha256')
        .update('smartmart-local-development-only-file-key')
        .digest();
    }

    const key = /^[a-f0-9]{64}$/i.test(configured)
      ? Buffer.from(configured, 'hex')
      : Buffer.from(configured, 'base64');
    if (key.length !== 32) {
      throw new Error('FILE_STORAGE_ENCRYPTION_KEY must encode exactly 32 bytes.');
    }
    return key;
  }

  async put(key: string, data: Buffer) {
    const path = this.path(key);
    const iv = randomBytes(GCM_IV_BYTES);
    const cipher = createCipheriv('aes-256-gcm', this.encryptionKey(), iv);
    const ciphertext = Buffer.concat([cipher.update(data), cipher.final()]);
    const payload = Buffer.concat([
      ENCRYPTED_FILE_MAGIC,
      iv,
      cipher.getAuthTag(),
      ciphertext,
    ]);

    await mkdir(this.root, { recursive: true, mode: 0o700 });
    await chmod(this.root, 0o700);
    await mkdir(dirname(path), { recursive: true, mode: 0o700 });
    await chmod(dirname(path), 0o700);
    await writeFile(path, payload, { mode: 0o600 });
    await chmod(path, 0o600);
  }

  async get(key: string) {
    const path = this.path(key);
    const stored = await readFile(path);

    // Transparently migrate legacy local plaintext files on first authorised read.
    if (!stored.subarray(0, ENCRYPTED_FILE_MAGIC.length).equals(ENCRYPTED_FILE_MAGIC)) {
      await this.put(key, stored);
      return stored;
    }

    const headerBytes = ENCRYPTED_FILE_MAGIC.length + GCM_IV_BYTES + GCM_TAG_BYTES;
    if (stored.length < headerBytes) {
      throw new Error('Encrypted storage object is truncated.');
    }

    const ivStart = ENCRYPTED_FILE_MAGIC.length;
    const tagStart = ivStart + GCM_IV_BYTES;
    const ciphertextStart = tagStart + GCM_TAG_BYTES;
    const iv = stored.subarray(ivStart, tagStart);
    const tag = stored.subarray(tagStart, ciphertextStart);
    const ciphertext = stored.subarray(ciphertextStart);

    const decipher = createDecipheriv('aes-256-gcm', this.encryptionKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  }

  async delete(key: string) {
    await rm(this.path(key), { force: true });
  }
}
