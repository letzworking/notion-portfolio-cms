import type { MetadataRoute } from 'next'
import { getBaseUrl } from '@/lib/site-url'

/**
 * robots.txt - F013
 * `/api/`를 차단하고 sitemap 경로를 안내한다.
 * Vercel 프리뷰 배포(`VERCEL_ENV === 'preview'`)는 프리뷰 URL이 색인되지 않도록 전체 차단한다.
 */
export default function robots(): MetadataRoute.Robots {
  const baseUrl = getBaseUrl()

  if (process.env.VERCEL_ENV === 'preview') {
    return { rules: { userAgent: '*', disallow: '/' } }
  }

  return {
    rules: { userAgent: '*', allow: '/', disallow: '/api/' },
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  }
}
