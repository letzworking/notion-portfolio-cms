/**
 * 노션 커서 기반 페이지네이션 수집 유틸리티
 * 노션 API는 한 번에 최대 100건만 반환하므로 `has_more`가 false가 될 때까지 이어서 조회한다.
 * 노션 클라이언트에 의존하지 않아 가짜 페이지 응답으로 단독 검증할 수 있다.
 */

/** 한 페이지 조회 결과 (노션 목록 응답의 공통 형태) */
export interface PageQueryResult<T> {
  results: T[]
  has_more: boolean
  next_cursor: string | null
}

/** 무한 반복 방어용 최대 페이지 수 (100건 × 50 = 5,000건) */
const MAX_PAGES = 50

/**
 * 모든 페이지를 순서대로 조회해 하나의 배열로 합친다
 * @param queryPage - 커서를 받아 한 페이지를 조회하는 함수 (첫 호출은 cursor 없음)
 * @param maxPages - 최대 페이지 수 (초과하면 오류)
 * @returns 모든 페이지의 결과를 이어 붙인 배열
 */
export async function collectAllPages<T>(
  queryPage: (cursor?: string) => Promise<PageQueryResult<T>>,
  maxPages = MAX_PAGES
): Promise<T[]> {
  const items: T[] = []
  let cursor: string | undefined

  for (let page = 0; page < maxPages; page++) {
    const response = await queryPage(cursor)
    items.push(...response.results)

    if (!response.has_more || !response.next_cursor) return items
    cursor = response.next_cursor
  }

  throw new Error(`노션 페이지네이션이 ${maxPages}페이지를 초과했습니다`)
}
