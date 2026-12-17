/** Where file bytes live. Swap the provider to use object storage (S3, R2). */
export abstract class StorageProvider {
  abstract put(key: string, data: Buffer): Promise<void>;
  abstract get(key: string): Promise<Buffer>;
  abstract delete(key: string): Promise<void>;
}
