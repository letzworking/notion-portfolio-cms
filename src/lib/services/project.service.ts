/**
 * 프로젝트 서비스 레이어 (F001, F010, F011)
 * 노션 '개발 프로젝트' DB에서 공개 대상 프로젝트만 조회·변환한다.
 */

import { createCachedFetcher, withDedup } from '@/lib/cache'
import {
  ERROR_MESSAGES,
  NOTION_PROPS,
  PORTFOLIO_CATEGORY,
} from '@/lib/constants'
import { logger } from '@/lib/logger'
import { getDataSourceId, notion } from '@/lib/notion'
import {
  isPublishedProject,
  transformNotionToProject,
} from '@/lib/utils/notion-parser'
import type { NotionPage } from '@/types/notion'
import type { Project } from '@/types/project'

/** 노션 data source에서 공개 대상 프로젝트 전체 조회 (페이지네이션 처리) */
async function fetchProjects(): Promise<Project[]> {
  try {
    const dataSourceId = await getDataSourceId()
    const projects: Project[] = []
    let cursor: string | undefined

    do {
      const response = await notion.dataSources.query({
        data_source_id: dataSourceId,
        page_size: 100,
        start_cursor: cursor,
        // 카테고리 AI + 공개 = true 이중 조건
        filter: {
          and: [
            {
              property: NOTION_PROPS.CATEGORY,
              multi_select: { contains: PORTFOLIO_CATEGORY },
            },
            { property: NOTION_PROPS.PUBLISHED, checkbox: { equals: true } },
          ],
        },
        sorts: [{ timestamp: 'last_edited_time', direction: 'descending' }],
      })

      for (const page of response.results) {
        if (!('properties' in page)) continue
        const notionPage = page as NotionPage
        // 쿼리 필터와 별개로 한 번 더 검증 (방어적 처리)
        if (!isPublishedProject(notionPage)) continue
        projects.push(transformNotionToProject(notionPage))
      }

      cursor = response.has_more
        ? (response.next_cursor ?? undefined)
        : undefined
    } while (cursor)

    logger.info('프로젝트 목록 조회 성공', { count: projects.length })
    return projects
  } catch (error) {
    logger.error('프로젝트 목록 조회 실패', { error })
    throw new Error(ERROR_MESSAGES.NOTION_API_ERROR)
  }
}

/** 캐싱이 적용된 프로젝트 목록 조회 (revalidate 300초 + 태그 재검증) */
const getCachedProjects = createCachedFetcher(fetchProjects, ['projects'])

/**
 * 공개 프로젝트 목록 조회 (캐싱 + Request Deduplication)
 * @returns 최근 수정일 내림차순 Project 배열
 */
export async function getProjects(): Promise<Project[]> {
  const projects = await withDedup('projects', getCachedProjects)
  return [...projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

/**
 * 프로젝트 단건 조회 (비공개·미존재 시 null → 404 처리용)
 * @param id - 노션 page id
 */
export async function getProjectById(id: string): Promise<Project | null> {
  const projects = await getProjects()
  return projects.find(p => p.id === id) ?? null
}

/**
 * 홈 대표 프로젝트 조회 (`대표` 우선, 없으면 최신순)
 * @param limit - 최대 건수 (기본 6)
 */
export async function getFeaturedProjects(limit = 6): Promise<Project[]> {
  const projects = await getProjects()
  const featured = projects.filter(p => p.featured)
  return (featured.length > 0 ? featured : projects).slice(0, limit)
}
