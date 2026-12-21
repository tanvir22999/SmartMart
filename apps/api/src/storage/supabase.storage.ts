import { StorageProvider } from './storage.provider.js';

export class SupabaseStorage extends StorageProvider {
  private readonly baseUrl: string;
  private readonly serviceKey: string;
  private readonly bucket: string;

  constructor() {
    super();
    const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const bucket = process.env.SUPABASE_STORAGE_BUCKET;

    if (!url || !key || !bucket) {
      throw new Error(
        'Supabase storage requires SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and SUPABASE_STORAGE_BUCKET.',
      );
    }

    this.baseUrl = url;
    this.serviceKey = key;
    this.bucket = bucket;
  }

  private objectUrl(key: string) {
    const cleanKey = key.replace(/^\/+/, '');
    return `${this.baseUrl}/storage/v1/object/${encodeURIComponent(this.bucket)}/${cleanKey}`;
  }

  async put(key: string, data: Buffer): Promise<void> {
    const res = await fetch(this.objectUrl(key), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.serviceKey}`,
        apikey: this.serviceKey,
        'Content-Type': 'application/octet-stream',
        'x-upsert': 'true',
      },
      body: new Uint8Array(data),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Supabase storage put failed (${res.status}): ${text}`);
    }
  }

  async get(key: string): Promise<Buffer> {
    const res = await fetch(this.objectUrl(key), {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${this.serviceKey}`,
        apikey: this.serviceKey,
      },
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Supabase storage get failed (${res.status}): ${text}`);
    }

    return Buffer.from(await res.arrayBuffer());
  }

  async delete(key: string): Promise<void> {
    const res = await fetch(this.objectUrl(key), {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${this.serviceKey}`,
        apikey: this.serviceKey,
      },
    });

    if (!res.ok && res.status !== 404) {
      const text = await res.text();
      throw new Error(`Supabase storage delete failed (${res.status}): ${text}`);
    }
  }
}