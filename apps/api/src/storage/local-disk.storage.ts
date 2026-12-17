import { Injectable } from '@nestjs/common';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { StorageProvider } from './storage.provider.js';

/**
 * Development storage. Files stay on this machine outside any public folder.
 * Production needs object storage (SRS NFR-SCAL-03).
 */
@Injectable()
export class LocalDiskStorage extends StorageProvider {
  private readonly root = resolve(process.env.STORAGE_DIR ?? '.storage');

  private path(key: string) {
    const full = resolve(this.root, key);
    if (!full.startsWith(this.root + sep)) {
      throw new Error('Invalid storage key.');
    }
    return full;
  }

  async put(key: string, data: Buffer) {
    const path = this.path(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, data);
  }

  get(key: string) {
    return readFile(this.path(key));
  }

  async delete(key: string) {
    await rm(this.path(key), { force: true });
  }
}
