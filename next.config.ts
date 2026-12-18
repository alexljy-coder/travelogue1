import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // GeoNames shards remain Node server files, never public/browser assets.
  outputFileTracingIncludes: { '/admin/**': ['./data/geography/[A-Z][A-Z].json.gz'] },
  outputFileTracingExcludes: { '/admin/**': ['./data/geography/._*'] },
  // All image routes deliver existing derivatives. Block optimizer URLs from
  // creating a shared cached copy that could outlive publication withdrawal.
  images: { localPatterns: [] },
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'X-Frame-Options', value: 'DENY' },
      ],
    }];
  },
};

export default nextConfig;
