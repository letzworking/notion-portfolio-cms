import type { MetadataRoute } from 'next'

/**
 * robots.txt (최소 골격) - F013
 * /api/ 차단과 sitemap 경로는 Task 020에서 구현한다.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/' },
  }
}
