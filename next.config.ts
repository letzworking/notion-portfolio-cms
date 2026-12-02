import type { NextConfig } from 'next'
import { OPTIMIZED_IMAGE_HOSTS } from './src/lib/image-hosts'

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // 메타데이터 스트리밍 비활성화: 동적 라우트(/projects)에서 title·description이 본문 뒤(<body>)로
  // 흘러가지 않고 항상 <head>에 들어가게 한다. 정적 metadata 객체라 응답 지연 비용은 없다.
  htmlLimitedBots: /.*/,
  compress: true,
  images: {
    formats: ['image/webp', 'image/avif'],
    remotePatterns: OPTIMIZED_IMAGE_HOSTS.map(hostname => ({
      protocol: 'https' as const,
      hostname,
    })),
  },
  experimental: {
    optimizePackageImports: ['lucide-react'],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'origin-when-cross-origin',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
        ],
      },
    ]
  },
}

export default nextConfig
