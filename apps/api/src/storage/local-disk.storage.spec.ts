import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { LocalDiskStorage } from './local-disk.storage.js';

describe('LocalDiskStorage', () => {
  let root: string;
  let storage: LocalDiskStorage;
  const originalStorageDir = process.env.STORAGE_DIR;
  const originalEncryptionKey = process.env.FILE_STORAGE_ENCRYPTION_KEY;
  const originalNodeEnv = process.env.NODE_ENV;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'smartmart-private-storage-'));
    process.env.STORAGE_DIR = root;
    process.env.FILE_STORAGE_ENCRYPTION_KEY = '0123456789abcdef'.repeat(4);
    process.env.NODE_ENV = 'test';
    storage = new LocalDiskStorage();
  });

  afterEach(async () => {
    if (originalStorageDir === undefined) delete process.env.STORAGE_DIR;
    else process.env.STORAGE_DIR = originalStorageDir;
    if (originalEncryptionKey === undefined) delete process.env.FILE_STORAGE_ENCRYPTION_KEY;
    else process.env.FILE_STORAGE_ENCRYPTION_KEY = originalEncryptionKey;
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
    await rm(root, { recursive: true, force: true });
  });

  it('refuses to run as production storage', () => {
    process.env.NODE_ENV = 'production';
    expect(() => new LocalDiskStorage()).toThrow('LocalDiskStorage is development/test only');
  });

  it('encrypts bytes at rest and decrypts them for authorised reads', async () => {
    const plaintext = Buffer.from('private seller verification evidence');
    const key = 'private/owner/file-1';

    await storage.put(key, plaintext);
    const onDisk = await readFile(join(root, key));

    expect(onDisk.subarray(0, 4).toString()).toBe('SMF1');
    expect(onDisk.includes(plaintext)).toBe(false);
    const expectedMode = process.platform === 'win32' ? 0o666 : 0o600;
    expect((await stat(join(root, key))).mode & 0o777).toBe(expectedMode);
    await expect(storage.get(key)).resolves.toEqual(plaintext);
  });

  it('migrates legacy plaintext files on first authorised read', async () => {
    const plaintext = Buffer.from('%PDF-1.7 legacy document');
    const key = 'private/owner/legacy';
    const path = join(root, key);
    await mkdir(join(root, 'private/owner'), { recursive: true });
    await writeFile(path, plaintext);

    await expect(storage.get(key)).resolves.toEqual(plaintext);
    const migrated = await readFile(path);
    expect(migrated.subarray(0, 4).toString()).toBe('SMF1');
    expect(migrated.includes(plaintext)).toBe(false);
  });

  it('rejects corrupted ciphertext or a different encryption key', async () => {
    const key = 'private/owner/file-2';
    await storage.put(key, Buffer.from('secret'));
    process.env.FILE_STORAGE_ENCRYPTION_KEY = 'abcdef0123456789'.repeat(4);

    await expect(storage.get(key)).rejects.toThrow();
  });

  it('rejects path traversal and deletes stored objects', async () => {
    await expect(storage.put('../outside', Buffer.from('x'))).rejects.toThrow('Invalid storage key.');
    await storage.put('private/owner/file-3', Buffer.from('secret'));
    await storage.delete('private/owner/file-3');
    await expect(readFile(join(root, 'private/owner/file-3'))).rejects.toThrow();
  });
});
