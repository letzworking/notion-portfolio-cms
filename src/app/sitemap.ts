import type { MetadataRoute } from 'next'
import { logger } from '@/lib/logger'
import { getProjects } from '@/lib/services/project.service'
import { getBaseUrl } from '@/lib/site-url'
import { toError } from '@/lib/utils/to-error'

/**
 * ISR 재검증 주기(초): 정적 리터럴만 허용되므로 `REVALIDATE_SECONDS`를 import할 수 없다.
 * 값을 바꿀 때는 `src/lib/constants.ts`의 `REVALIDATE_SECONDS`와 함께 수정한다.
 * 재검증 API(`tag: projects`)로도 갱신된다 (`getProjects()`의 캐시 태그를 공유).
 */
export const revalidate = 300

/**
 * 사이트맵 - F013
 * 홈·목록·공개 프로젝트 상세만 포함한다 (비공개 행은 `getProjects()`에 없으므로 자동 제외).
 * 노션 조회에 실패하면 정적 두 URL만 반환해 응답·빌드가 깨지지 않게 한다.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getBaseUrl()
  const entries: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/` },
    { url: `${baseUrl}/projects` },
  ]

  try {
    const projects = await getProjects()
    for (const project of projects) {
      const lastModified = new Date(project.updatedAt)
      entries.push({
        url: `${baseUrl}/projects/${encodeURIComponent(project.id)}`,
        // 해석할 수 없는 날짜는 생략한다 (잘못된 값으로 크롤러를 혼란시키지 않기 위함)
        ...(Number.isNaN(lastModified.getTime()) ? {} : { lastModified }),
      })
    }
  } catch (error) {
    logger.error(
      '사이트맵 프로젝트 조회 실패, 정적 URL만 반환',
      undefined,
      toError(error)
    )
  }

  return entries
}
