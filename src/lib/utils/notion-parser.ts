/**
 * Notion 페이지 → Project 변환 유틸리티 (F011 공개 필드 화이트리스트)
 * NOTION_PROPS에 정의된 속성만 읽으므로 비공개 필드(비고·소스 위치 등)는 모델에 포함되지 않는다.
 */

import { NOTION_PROPS, PROJECT_STATUSES } from '@/lib/constants'
import type { NotionPage } from '@/types/notion'
import type { Project, ProjectStatus } from '@/types/project'

type NotionProp = NotionPage['properties'][string]

/** rich_text/title 배열에서 plain text 추출 */
function extractPlainText(
  textArray: Array<{ plain_text: string }> | undefined | null
): string {
  return textArray ? textArray.map(t => t.plain_text).join('') : ''
}

/** 속성에서 문자열 추출 (title / rich_text) */
function getText(prop: NotionProp | undefined): string {
  if (!prop) return ''
  if (prop.type === 'title') return extractPlainText(prop.title)
  if (prop.type === 'rich_text') return extractPlainText(prop.rich_text)
  return ''
}

/** multi_select 속성의 이름 목록 */
function getMultiSelect(prop: NotionProp | undefined): string[] {
  return prop?.type === 'multi_select' ? prop.multi_select.map(o => o.name) : []
}

/** checkbox 속성 값 */
function getCheckbox(prop: NotionProp | undefined): boolean {
  return prop?.type === 'checkbox' ? prop.checkbox : false
}

/** 진행 상태를 ProjectStatus로 매핑 (알 수 없으면 검토중) */
function mapStatus(prop: NotionProp | undefined): ProjectStatus {
  const name = prop?.type === 'select' ? prop.select?.name : undefined
  return PROJECT_STATUSES.find(s => s === name) ?? '검토중'
}

/** files 속성의 첫 번째 이미지 URL */
function getFirstFileUrl(prop: NotionProp | undefined): string | undefined {
  if (prop?.type !== 'files' || prop.files.length === 0) return undefined
  const file = prop.files[0]
  return file.type === 'external' ? file.external.url : file.file.url
}

/**
 * 카테고리에 'AI'가 포함되고 공개 체크가 된 페이지인지 확인 (이중 조건)
 */
export function isPublishedProject(page: NotionPage): boolean {
  const props = page.properties
  return (
    getCheckbox(props[NOTION_PROPS.PUBLISHED]) &&
    getMultiSelect(props[NOTION_PROPS.CATEGORY]).includes('AI')
  )
}

/**
 * Notion 페이지를 Project 객체로 변환
 * @param page - Notion 프로젝트 페이지
 */
export function transformNotionToProject(page: NotionPage): Project {
  const props = page.properties

  const linkProp = props[NOTION_PROPS.LINK]
  const links =
    linkProp?.type === 'url' && linkProp.url
      ? [{ label: 'GitHub / Demo', url: linkProp.url }]
      : []

  const updatedProp = props[NOTION_PROPS.UPDATED_AT]
  const updatedAt =
    (updatedProp?.type === 'date' && updatedProp.date?.start) ||
    page.last_edited_time

  return {
    id: page.id,
    title: getText(props[NOTION_PROPS.TITLE]) || '제목 없음',
    summary: getText(props[NOTION_PROPS.SUMMARY]),
    languages: getMultiSelect(props[NOTION_PROPS.LANGUAGES]),
    techStack: getMultiSelect(props[NOTION_PROPS.TECH_STACK]),
    status: mapStatus(props[NOTION_PROPS.STATUS]),
    coverImageUrl: getFirstFileUrl(props[NOTION_PROPS.COVER]),
    links,
    highlight: getText(props[NOTION_PROPS.HIGHLIGHT]) || undefined,
    featured: getCheckbox(props[NOTION_PROPS.FEATURED]),
    updatedAt: new Date(updatedAt).toISOString(),
  }
}
