/**
 * 노션 data source 쿼리 필터·정렬의 최소 구현 (스텁 서버용)
 *
 * 앱이 실제로 보내는 형태(`and` 안의 `multi_select.contains`·`checkbox.equals`, 최근 수정 시각 정렬)만
 * 지원한다. 지원하지 않는 형태는 조용히 무시하지 않고 오류로 돌려, 앱의 쿼리가 바뀌었을 때
 * 스텁이 잘못된 결과를 내는 대신 테스트가 실패하게 한다.
 */

import type { NotionPage } from '@/types/notion'

/** 지원하지 않는 요청 형태 (스텁이 400으로 응답한다) */
export class UnsupportedStubRequestError extends Error {}

type FilterObject = Record<string, unknown>

function isObject(value: unknown): value is FilterObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** 페이지의 속성 하나를 꺼낸다 (없으면 undefined) */
function getProperty(page: NotionPage, name: string): FilterObject | undefined {
  const property = (page.properties as Record<string, unknown>)[name]
  return isObject(property) ? property : undefined
}

/**
 * 페이지가 필터에 맞는지 확인한다
 * @param page - 검사할 페이지
 * @param filter - 노션 쿼리의 filter 값 (없으면 모두 통과)
 */
export function matchesNotionFilter(
  page: NotionPage,
  filter: unknown
): boolean {
  if (filter === undefined || filter === null) return true
  if (!isObject(filter)) {
    throw new UnsupportedStubRequestError('filter는 객체여야 합니다')
  }

  if (Array.isArray(filter.and)) {
    return filter.and.every(child => matchesNotionFilter(page, child))
  }
  if (Array.isArray(filter.or)) {
    return filter.or.some(child => matchesNotionFilter(page, child))
  }

  const { property: propertyName } = filter
  if (typeof propertyName !== 'string') {
    throw new UnsupportedStubRequestError('지원하지 않는 필터 형태입니다')
  }
  const property = getProperty(page, propertyName)

  if (isObject(filter.multi_select) && 'contains' in filter.multi_select) {
    const expected = filter.multi_select.contains
    const options = property?.multi_select
    return (
      Array.isArray(options) &&
      options.some(option => isObject(option) && option.name === expected)
    )
  }
  if (isObject(filter.checkbox) && 'equals' in filter.checkbox) {
    return property?.checkbox === filter.checkbox.equals
  }

  throw new UnsupportedStubRequestError(
    `지원하지 않는 필터 조건입니다 (속성: ${propertyName})`
  )
}

/**
 * 정렬을 적용한 새 배열을 돌려준다 (최근 수정 시각 정렬만 지원, 없으면 원래 순서)
 * @param pages - 정렬할 페이지
 * @param sorts - 노션 쿼리의 sorts 값
 */
export function sortNotionPages(
  pages: NotionPage[],
  sorts: unknown
): NotionPage[] {
  if (sorts === undefined || sorts === null) return [...pages]
  if (!Array.isArray(sorts) || sorts.length !== 1 || !isObject(sorts[0])) {
    throw new UnsupportedStubRequestError('지원하지 않는 정렬 형태입니다')
  }

  const [sort] = sorts
  if (
    sort.timestamp !== 'last_edited_time' ||
    (sort.direction !== 'ascending' && sort.direction !== 'descending')
  ) {
    throw new UnsupportedStubRequestError('last_edited_time 정렬만 지원합니다')
  }

  const direction = sort.direction === 'ascending' ? 1 : -1
  return [...pages].sort(
    (a, b) => direction * a.last_edited_time.localeCompare(b.last_edited_time)
  )
}
