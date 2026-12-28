import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  webpack: (config) => {
    config.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }
    return config
  },
  turbopack: { root: process.cwd() },
  serverExternalPackages: ['@payloadcms/db-sqlite', 'file-type', 'libsql', 'sharp'],
  experimental: {
    cpus: 2,
    serverActions: { bodySizeLimit: '4mb' },
  },
  // Use Payload's built-in logout view instead of the exported SSO handler.
  async redirects() {
    return [{ source: '/admin/logout', destination: '/admin/sign-out', permanent: false }]
  },
  env: {
    NEXT_PUBLIC_SITE_URL:
      process.env.NEXT_PUBLIC_SITE_URL || `http://127.0.0.1:${process.env.PORT || 3000}`,
  },
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
