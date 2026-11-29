import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Enable standalone output for Docker deployment
  output: 'standalone',

  // The service worker must always be re-checked so updates reach installed apps
  async headers() {
    return [
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
    ]
  },
  
  // Disable ESLint during build for deployment
  eslint: {
    ignoreDuringBuilds: true,
  },
  
  // Disable TypeScript checking during build for deployment  
  typescript: {
    ignoreBuildErrors: true,
  },
  
  images: {
    // /public/uploads is bind-mounted into the app container at runtime,
    // and sharp is installed — the optimizer can serve uploads correctly.
    remotePatterns: [
      { protocol: 'https', hostname: '**' },
      { protocol: 'http', hostname: '**' },
    ],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [64, 128, 256, 384, 512],
    formats: ['image/webp'],
    minimumCacheTTL: 2592000, // 30 days
  },
};

export default nextConfig;
