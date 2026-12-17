import type { NextConfig } from "next";
import path from "node:path";

const apiInternalUrl = (process.env.API_INTERNAL_URL || "http://localhost:3001").replace(/\\/+$/, "");

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: `${apiInternalUrl}/api/v1/:path*`,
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
