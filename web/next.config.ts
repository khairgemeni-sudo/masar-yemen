import type { NextConfig } from 'next';

const internalApiUrl = (
  process.env.INTERNAL_API_URL || 'http://127.0.0.1:4000'
).replace(/\/$/, '');

const nextConfig: NextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: `${internalApiUrl}/api/v1/:path*`,
      },
      {
        source: '/health',
        destination: `${internalApiUrl}/health`,
      },
    ];
  },
};

export default nextConfig;
