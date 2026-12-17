import type { NextConfig } from "next";
import path from "node:path";

const configuredApiOrigin =
  process.env.API_INTERNAL_URL ||
  (process.env.NODE_ENV === 'development' ? 'http://localhost:3001' : '');
const apiInternalUrl = configuredApiOrigin.replace(/\/+$/, '');
if (!apiInternalUrl && process.env.NODE_ENV === 'production') {
  console.warn('API_INTERNAL_URL is not configured; the /api/v1 proxy will be disabled.');
}

const nextConfig: NextConfig = {
  async rewrites() {
    if (!apiInternalUrl) return [];
    return [
      {
        source: '/api/v1/:path*',
        destination: apiInternalUrl + '/api/v1/:path*',
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self)' },
          { key: 'Content-Security-Policy', value: "object-src 'none'; base-uri 'self'; frame-ancestors 'none'" },
        ],
      },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  allowedDevOrigins: ["192.168.0.101", "localhost"],
  turbopack: {
    root: path.join(__dirname),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
