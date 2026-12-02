/**
 * Notion 페이지 → Project 변환 유틸리티 (F011 공개 필드 화이트리스트)
 *
 * 규칙
 * - NOTION_PROPS에 정의된 속성만 읽는다 (명시 매핑). 그 외 속성(비고·소스 위치 등)은 읽지 않는다.
 * - 변환 결과는 `.strict()` Zod 스키마로 검증한다: 선언하지 않은 필드가 섞이면 실패한다.
 * - 필수 필드(프로젝트명·진행 상태)가 없거나 형식이 틀린 페이지는 로그를 남기고 건너뛴다(null 반환).
 *   한 건의 오류가 전체 목록을 깨뜨리지 않게 하기 위함이다.
 * - 알 수 없는 진행 상태 값은 항목을 유지하고 경고 로그를 남긴 뒤 '검토중'으로 표시한다
 *   (진행 상태가 비어 있는 경우와 다르게, 데이터를 숨기지 않기 위함).
 */

import { z } from 'zod'
import {
  NOTION_PROPS,
  PORTFOLIO_CATEGORY,
  PROJECT_STATUSES,
} from '@/lib/constants'
import { logger } from '@/lib/logger'
import type { NotionPage } from '@/types/notion'
import type { Project, ProjectStatus } from '@/types/project'

type NotionProp = NotionPage['properties'][string]

/** 알 수 없는 진행 상태일 때 대신 표시할 값 */
const FALLBACK_STATUS: ProjectStatus = '검토중'

/** http·https 주소인지 확인 (이미지·링크에 허용하는 프로토콜) */
function isHttpUrl(value: string): boolean {
  try {
    const { protocol } = new URL(value)
    return protocol === 'http:' || protocol === 'https:'
  } catch {
    return false
  }
}

/** 변환 결과의 형태 (화이트리스트). 선언하지 않은 키는 허용하지 않는다. */
const projectSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    summary: z.string(),
    languages: z.array(z.string().min(1)),
    techStack: z.array(z.string().min(1)),
    status: z.custom<ProjectStatus>(
      value =>
        typeof value === 'string' &&
        PROJECT_STATUSES.includes(value as ProjectStatus),
      '허용된 진행 상태가 아닙니다'
    ),
    coverImageUrl: z.string().refine(isHttpUrl).optional(),
    links: z.array(
      z.object({
        label: z.string().min(1),
        url: z.string().refine(isHttpUrl),
      })
    ),
    highlight: z.string().min(1).optional(),
    featured: z.boolean(),
    updatedAt: z.iso.datetime(),
  })
  .strict()

/** rich_text/title 배열에서 plain text 추출 */
function extractPlainText(
  textArray: Array<{ plain_text: string }> | undefined | null
): string {
  return textArray ? textArray.map(t => t.plain_text).join('') : ''
}

/** 속성에서 문자열 추출 (title / rich_text), 앞뒤 공백 제거 */
function getText(prop: NotionProp | undefined): string {
  if (!prop) return ''
  if (prop.type === 'title') return extractPlainText(prop.title).trim()
  if (prop.type === 'rich_text') return extractPlainText(prop.rich_text).trim()
  return ''
}

/** multi_select 속성의 이름 목록 (빈 값은 제외) */
function getMultiSelect(prop: NotionProp | undefined): string[] {
  return prop?.type === 'multi_select'
    ? prop.multi_select.map(o => o.name.trim()).filter(Boolean)
    : []
}

/** checkbox 속성 값 */
function getCheckbox(prop: NotionProp | undefined): boolean {
  return prop?.type === 'checkbox' ? prop.checkbox : false
}

/**
 * 진행 상태 읽기
 * - 비어 있음 → undefined (필수 필드 누락으로 건너뜀)
 * - 허용된 값 → 그대로
 * - 알 수 없는 값 → 경고 로그 + '검토중'
 */
function readStatus(
  prop: NotionProp | undefined,
  pageId: string
): ProjectStatus | undefined {
  const name = prop?.type === 'select' ? prop.select?.name : undefined
  if (!name) return undefined

  const known = PROJECT_STATUSES.find(status => status === name)
  if (known) return known

  logger.warn('알 수 없는 진행 상태: 검토중으로 표시', {
    pageId,
    status: name,
  })
  return FALLBACK_STATUS
}

/** 이미지 주소가 http·https이면 그대로 반환, 아니면 경고 로그 후 undefined */
function pickSafeImageUrl(url: string, pageId: string): string | undefined {
  if (isHttpUrl(url)) return url

  logger.warn('안전하지 않은 대표 이미지 주소: 무시', { pageId })
  return undefined
}

/**
 * 대표 이미지 URL 읽기 (http·https만)
 * 1순위: `대표 이미지` 속성의 첫 번째 파일
 * 2순위: 속성이 비어 있으면 노션 페이지 커버로 대체
 * `file` 타입은 노션이 발급한 임시 URL(약 1시간 만료)이고, `external` 타입은 외부 주소다.
 */
function readCoverUrl(page: NotionPage): string | undefined {
  const prop = page.properties[NOTION_PROPS.COVER]

  if (prop?.type === 'files' && prop.files.length > 0) {
    const file = prop.files[0]
    const url = file.type === 'external' ? file.external.url : file.file.url
    return pickSafeImageUrl(url, page.id)
  }

  const { cover } = page
  if (!cover) return undefined

  const coverUrl =
    cover.type === 'external' ? cover.external.url : cover.file.url
  return pickSafeImageUrl(coverUrl, page.id)
}

/** 링크 라벨 (GitHub 주소는 'GitHub', 그 밖에는 '사이트 방문') */
function linkLabel(url: string): string {
  const { hostname } = new URL(url)
  return hostname === 'github.com' || hostname.endsWith('.github.com')
    ? 'GitHub'
    : '사이트 방문'
}

/**
 * 링크 읽기: `링크`는 url 속성이라 값이 하나뿐이므로 최대 1개
 * (여러 링크가 필요하면 속성 타입을 확장해야 한다). http·https가 아니면 무시한다.
 */
function readLinks(
  prop: NotionProp | undefined,
  pageId: string
): Project['links'] {
  if (prop?.type !== 'url' || !prop.url) return []

  const url = prop.url.trim()
  if (!isHttpUrl(url)) {
    logger.warn('안전하지 않은 링크 주소: 무시', { pageId })
    return []
  }
  return [{ label: linkLabel(url), url }]
}

/**
 * 최근 수정일 읽기: `최근 수정일` 속성을 우선하고, 비었거나 해석할 수 없으면 노션 `last_edited_time`
 * @returns ISO 8601 문자열 (둘 다 해석할 수 없으면 빈 문자열 → 스키마 검증에서 건너뜀)
 */
function readUpdatedAt(prop: NotionProp | undefined, fallback: string): string {
  const start = prop?.type === 'date' ? prop.date?.start : undefined

  for (const candidate of [start, fallback]) {
    if (!candidate) continue
    const date = new Date(candidate)
    if (!Number.isNaN(date.getTime())) return date.toISOString()
  }
  return ''
}

/**
 * 카테고리에 포트폴리오 대상 카테고리가 포함되고 공개 체크가 된 페이지인지 확인 (이중 조건)
 * @param page - Notion 프로젝트 페이지
 */
export function isPublishedProject(page: NotionPage): boolean {
  const props = page.properties
  return (
    getCheckbox(props[NOTION_PROPS.PUBLISHED]) &&
    getMultiSelect(props[NOTION_PROPS.CATEGORY]).includes(PORTFOLIO_CATEGORY)
  )
}

/**
 * Notion 페이지를 Project 객체로 변환
 * @param page - Notion 프로젝트 페이지
 * @returns 변환된 Project, 필수 필드 누락·형식 오류이면 null (로그 기록)
 */
export function transformNotionToProject(page: NotionPage): Project | null {
  const props = page.properties

  const draft = {
    id: page.id,
    title: getText(props[NOTION_PROPS.TITLE]),
    summary: getText(props[NOTION_PROPS.SUMMARY]),
    languages: getMultiSelect(props[NOTION_PROPS.LANGUAGES]),
    techStack: getMultiSelect(props[NOTION_PROPS.TECH_STACK]),
    status: readStatus(props[NOTION_PROPS.STATUS], page.id),
    coverImageUrl: readCoverUrl(page),
    links: readLinks(props[NOTION_PROPS.LINK], page.id),
    highlight: getText(props[NOTION_PROPS.HIGHLIGHT]) || undefined,
    featured: getCheckbox(props[NOTION_PROPS.FEATURED]),
    updatedAt: readUpdatedAt(
      props[NOTION_PROPS.UPDATED_AT],
      page.last_edited_time
    ),
  }

  const result = projectSchema.safeParse(draft)
  if (!result.success) {
    // 값 대신 문제가 된 필드 경로만 기록한다
    logger.warn('프로젝트 변환 실패: 건너뜀', {
      pageId: page.id,
      fields: result.error.issues.map(issue => issue.path.join('.')),
    })
    return null
  }

  return result.data
}
