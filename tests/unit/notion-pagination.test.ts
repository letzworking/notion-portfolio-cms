/**
 * 노션 커서 기반 페이지네이션 수집 테스트
 * 100건 초과 목록을 끝까지 모으는지, 무한 반복을 막는지 확인한다.
 */

import { describe, expect, it, vi } from 'vitest'
import {
  collectAllPages,
  type PageQueryResult,
} from '@/lib/utils/notion-pagination'

/** 항목 배열을 pageSize 단위로 나눠 돌려주는 가짜 조회 함수 (커서 = 시작 위치) */
function createPagedQuery<T>(items: T[], pageSize: number) {
  return vi.fn(async (cursor?: string): Promise<PageQueryResult<T>> => {
    const start = cursor === undefined ? 0 : Number(cursor)
    const end = start + pageSize
    return {
      results: items.slice(start, end),
      has_more: end < items.length,
      next_cursor: end < items.length ? String(end) : null,
    }
  })
}

describe('collectAllPages', () => {
  it('한 페이지면 한 번만 조회한다 (첫 호출은 커서 없음)', async () => {
    const query = createPagedQuery(['a', 'b', 'c'], 100)
    await expect(collectAllPages(query)).resolves.toEqual(['a', 'b', 'c'])
    expect(query).toHaveBeenCalledTimes(1)
    expect(query).toHaveBeenNthCalledWith(1, undefined)
  })

  it('결과가 비어 있어도 빈 배열을 돌려준다', async () => {
    const query = createPagedQuery<string>([], 100)
    await expect(collectAllPages(query)).resolves.toEqual([])
    expect(query).toHaveBeenCalledTimes(1)
  })

  it('여러 페이지를 순서대로 이어 붙이고, 앞 페이지의 커서를 다음 호출에 넘긴다', async () => {
    const items = Array.from({ length: 250 }, (_, index) => index)
    const query = createPagedQuery(items, 100)

    await expect(collectAllPages(query)).resolves.toEqual(items)
    expect(query).toHaveBeenCalledTimes(3)
    expect(query).toHaveBeenNthCalledWith(1, undefined)
    expect(query).toHaveBeenNthCalledWith(2, '100')
    expect(query).toHaveBeenNthCalledWith(3, '200')
  })

  it('100건 경계: 정확히 100건은 1번, 101건은 2번 조회한다', async () => {
    const hundred = createPagedQuery(
      Array.from({ length: 100 }, (_, i) => i),
      100
    )
    await expect(collectAllPages(hundred)).resolves.toHaveLength(100)
    expect(hundred).toHaveBeenCalledTimes(1)

    const hundredOne = createPagedQuery(
      Array.from({ length: 101 }, (_, i) => i),
      100
    )
    await expect(collectAllPages(hundredOne)).resolves.toHaveLength(101)
    expect(hundredOne).toHaveBeenCalledTimes(2)
  })

  it('has_more가 true여도 next_cursor가 없으면 거기서 멈춘다 (무한 반복 방지)', async () => {
    const query = vi.fn(
      async (): Promise<PageQueryResult<string>> => ({
        results: ['x'],
        has_more: true,
        next_cursor: null,
      })
    )
    await expect(collectAllPages(query)).resolves.toEqual(['x'])
    expect(query).toHaveBeenCalledTimes(1)
  })

  it('has_more가 false이면 next_cursor가 있어도 멈춘다', async () => {
    const query = vi.fn(
      async (): Promise<PageQueryResult<string>> => ({
        results: ['x'],
        has_more: false,
        next_cursor: 'ignored',
      })
    )
    await expect(collectAllPages(query)).resolves.toEqual(['x'])
    expect(query).toHaveBeenCalledTimes(1)
  })

  it('페이지는 직렬로 조회한다 (앞 응답을 받은 뒤 다음을 요청)', async () => {
    const log: string[] = []
    const query = vi.fn(
      async (cursor?: string): Promise<PageQueryResult<number>> => {
        log.push(`start:${cursor ?? 'first'}`)
        await new Promise(resolve => setTimeout(resolve, 1))
        log.push(`end:${cursor ?? 'first'}`)
        return cursor === undefined
          ? { results: [1], has_more: true, next_cursor: 'c2' }
          : { results: [2], has_more: false, next_cursor: null }
      }
    )

    await collectAllPages(query)
    expect(log).toEqual(['start:first', 'end:first', 'start:c2', 'end:c2'])
  })

  it('최대 페이지 수를 넘기면 오류를 던진다 (경계: N페이지는 허용, 계속되면 거절)', async () => {
    // 3페이지에서 끝나는 목록: 최대 3페이지면 통과
    const threePages = createPagedQuery(
      Array.from({ length: 30 }, (_, i) => i),
      10
    )
    await expect(collectAllPages(threePages, 3)).resolves.toHaveLength(30)
    expect(threePages).toHaveBeenCalledTimes(3)

    // 4페이지짜리 목록은 최대 3페이지에서 거절, 4번째 조회는 하지 않는다
    const fourPages = createPagedQuery(
      Array.from({ length: 40 }, (_, i) => i),
      10
    )
    await expect(collectAllPages(fourPages, 3)).rejects.toThrow(
      '노션 페이지네이션이 3페이지를 초과했습니다'
    )
    expect(fourPages).toHaveBeenCalledTimes(3)
  })

  it('기본 최대 페이지 수는 50 (끝나지 않는 응답은 50번째에서 중단)', async () => {
    const endless = vi.fn(
      async (cursor?: string): Promise<PageQueryResult<number>> => ({
        results: [Number(cursor ?? 0)],
        has_more: true,
        next_cursor: String(Number(cursor ?? 0) + 1),
      })
    )
    await expect(collectAllPages(endless)).rejects.toThrow(
      '노션 페이지네이션이 50페이지를 초과했습니다'
    )
    expect(endless).toHaveBeenCalledTimes(50)
  })

  it('조회가 실패하면 오류를 그대로 전달하고 이후 조회를 하지 않는다', async () => {
    const failure = new Error('노션 429')
    const query = vi
      .fn<(cursor?: string) => Promise<PageQueryResult<number>>>()
      .mockResolvedValueOnce({
        results: [1],
        has_more: true,
        next_cursor: 'c2',
      })
      .mockRejectedValueOnce(failure)

    await expect(collectAllPages(query)).rejects.toBe(failure)
    expect(query).toHaveBeenCalledTimes(2)
  })
})
