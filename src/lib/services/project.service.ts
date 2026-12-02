/**
 * 프로젝트 서비스 레이어 (F001, F010, F011)
 * 노션 '포트폴리오 프로젝트' DB에서 공개 대상 프로젝트만 조회·변환한다.
 */

import { createCachedFetcher, withDedup } from '@/lib/cache'
import {
  CACHE_KEYS,
  CACHE_TAGS,
  ERROR_MESSAGES,
  MAX_BLOCK_COUNT,
  MAX_BLOCK_DEPTH,
  NOTION_PROPS,
  PORTFOLIO_CATEGORY,
} from '@/lib/constants'
import { sortProjects } from '@/lib/filters'
import { logger } from '@/lib/logger'
import { getDataSourceId, limitNotion, notion } from '@/lib/notion'
import {
  convertBlocks,
  countUnsupported,
} from '@/lib/utils/notion-block-parser'
import { fetchBlockTree } from '@/lib/utils/notion-block-tree'
import { collectAllPages } from '@/lib/utils/notion-pagination'
import {
  isPublishedProject,
  transformNotionToProject,
} from '@/lib/utils/notion-parser'
import {
  findAdjacentProjects,
  type AdjacentProjects,
} from '@/lib/utils/adjacent'
import { pickFeaturedProjects } from '@/lib/utils/featured'
import { toError } from '@/lib/utils/to-error'
import type { Block } from '@/types/block'
import type { NotionPage } from '@/types/notion'
import type { Project } from '@/types/project'

/**
 * 마지막으로 조회에 성공한 목록 (프로세스 메모리)
 * `unstable_cache`는 만료 후 재조회가 실패하면 오류를 그대로 던질 뿐 이전 값을 돌려주지 않으므로
 * (Task 011에서 확인), 노션 장애 시 이 값으로 대체해 사이트가 계속 동작하게 한다.
 * 서버리스 환경에서는 인스턴스별 메모리라 콜드 스타트 직후에는 비어 있을 수 있다.
 */
let lastGoodProjects: Project[] | null = null

/**
 * 노션 data source에서 공개 대상 프로젝트 전체 조회 (페이지네이션 처리)
 * 변환에 실패한 페이지(필수 필드 누락 등)는 건너뛰고 나머지를 반환한다.
 */
async function fetchProjects(): Promise<Project[]> {
  try {
    const dataSourceId = await getDataSourceId()

    const pages = await collectAllPages(cursor =>
      limitNotion(() =>
        notion.dataSources.query({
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
      )
    )

    const projects: Project[] = []
    let skipped = 0

    for (const page of pages) {
      if (!('properties' in page)) continue
      const notionPage = page as NotionPage
      // 쿼리 필터와 별개로 한 번 더 검증 (방어적 처리)
      if (!isPublishedProject(notionPage)) continue

      const project = transformNotionToProject(notionPage)
      if (project) projects.push(project)
      else skipped += 1
    }

    logger.info('프로젝트 목록 조회 성공', { count: projects.length, skipped })
    lastGoodProjects = projects
    return projects
  } catch (error) {
    // 원인은 서버 로그에만 남기고, 사용자에게는 일반 메시지만 던진다
    logger.error('프로젝트 목록 조회 실패', undefined, toError(error))

    // 이전에 성공한 데이터가 있으면 그것으로 대체한다 (다음 재검증 주기에 다시 시도)
    if (lastGoodProjects) {
      logger.warn('마지막 성공 데이터로 대체', {
        count: lastGoodProjects.length,
      })
      return lastGoodProjects
    }
    throw new Error(ERROR_MESSAGES.NOTION_API_ERROR)
  }
}

/** 캐싱이 적용된 프로젝트 목록 조회 (revalidate 300초 + 태그 재검증) */
const getCachedProjects = createCachedFetcher(fetchProjects, [
  CACHE_KEYS.PROJECTS,
])

/**
 * 공개 프로젝트 목록 조회 (캐싱 + Request Deduplication)
 * @returns 최근 수정일 내림차순 Project 배열
 */
export async function getProjects(): Promise<Project[]> {
  const projects = await withDedup(CACHE_KEYS.PROJECTS, getCachedProjects)
  // 목록 페이지·이전/다음과 같은 정렬 기준(sortProjects)을 쓴다
  return sortProjects(projects)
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
 * 이전/다음 프로젝트 조회 (목록 기본 정렬 기준, 추가 노션 호출 없음)
 * 캐시·중복 제거된 `getProjects()` 결과에서 계산하며, 비공개·미존재 id는 둘 다 null이다.
 * @param id - 기준 프로젝트 id
 */
export async function getAdjacentProjects(
  id: string
): Promise<AdjacentProjects> {
  return findAdjacentProjects(await getProjects(), id)
}

/**
 * 홈 대표 프로젝트 조회 (`대표` 우선, 없으면 최신순)
 * @param limit - 최대 건수 (기본 6)
 */
export async function getFeaturedProjects(limit = 6): Promise<Project[]> {
  return pickFeaturedProjects(await getProjects(), limit)
}

/** 마지막으로 조회에 성공한 본문 (프로젝트 id별, 프로세스 메모리). 목록의 폴백과 같은 이유로 둔다. */
const lastGoodBlocks = new Map<string, Block[]>()

/** 노션 페이지 본문을 조회해 내부 Block 배열로 변환 */
async function fetchProjectBlocks(id: string): Promise<Block[]> {
  try {
    const { nodes, truncated, depthLimited } = await fetchBlockTree(
      (blockId, cursor) =>
        limitNotion(() =>
          notion.blocks.children.list({
            block_id: blockId,
            page_size: 100,
            start_cursor: cursor,
          })
        ),
      id,
      { maxDepth: MAX_BLOCK_DEPTH, maxBlocks: MAX_BLOCK_COUNT }
    )
    const blocks = convertBlocks(nodes)

    const unsupported = countUnsupported(blocks)
    logger.info('프로젝트 본문 조회 성공', {
      pageId: id,
      blocks: blocks.length,
      unsupported,
      truncated,
      depthLimited,
    })
    if (truncated || depthLimited) {
      logger.warn('본문 일부를 생략했습니다 (개수·깊이 한도)', {
        pageId: id,
        truncated,
        depthLimited,
      })
    }

    lastGoodBlocks.set(id, blocks)
    return blocks
  } catch (error) {
    logger.error('프로젝트 본문 조회 실패', { pageId: id }, toError(error))

    const lastGood = lastGoodBlocks.get(id)
    if (lastGood) {
      logger.warn('마지막 성공 본문으로 대체', { pageId: id })
      return lastGood
    }
    throw new Error(ERROR_MESSAGES.NOTION_API_ERROR)
  }
}

/**
 * 프로젝트 본문 블록 조회 (캐싱 + Request Deduplication)
 * 공개 목록에 없는 id(비공개·AI 아님·잘못된 id)는 노션 본문을 조회하지 않고 빈 배열을 반환한다.
 * 캐시는 `projects`(전체 재검증)와 `project:{id}`(해당 프로젝트만 재검증) 태그를 모두 갖는다.
 * @param id - 노션 page id
 */
export async function getProjectBlocks(id: string): Promise<Block[]> {
  const project = await getProjectById(id)
  if (!project) return []

  const getCachedBlocks = createCachedFetcher(
    () => fetchProjectBlocks(id),
    [CACHE_KEYS.BLOCKS, id],
    [CACHE_TAGS.PROJECTS, CACHE_TAGS.project(id)]
  )
  return withDedup(`${CACHE_KEYS.BLOCKS}:${id}`, getCachedBlocks)
}
