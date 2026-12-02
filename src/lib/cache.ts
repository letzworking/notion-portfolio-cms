/**
 * Next.js 캐싱 유틸리티
 * unstable_cache로 Notion API 응답을 캐싱하고, 동시 요청 중복을 제거한다.
 */

import { unstable_cache } from 'next/cache'
import { CACHE_TAGS, REVALIDATE_SECONDS } from '@/lib/constants'

/**
 * 비동기 조회 함수를 unstable_cache로 래핑
 * @param fetcher - 원본 조회 함수
 * @param keyParts - 캐시 키 구분자 (대상마다 달라야 서로 덮어쓰지 않는다)
 * @param tags - 재검증 태그 (기본: 프로젝트 목록 태그)
 * @returns 캐싱이 적용된 함수 (태그 기반 온디맨드 재검증 지원)
 */
export function createCachedFetcher<A extends unknown[], R>(
  fetcher: (...args: A) => Promise<R>,
  keyParts: string[],
  tags: string[] = [CACHE_TAGS.PROJECTS]
) {
  return unstable_cache(fetcher, keyParts, {
    revalidate: REVALIDATE_SECONDS,
    tags,
  })
}

/** 진행 중인 요청 추적 맵 (Request Deduplication) */
const pendingRequests = new Map<string, Promise<unknown>>()

/**
 * 동일 key에 대한 동시 요청 시 하나의 Promise를 공유
 * @param key - 요청 식별 키
 * @param fetcher - 조회 함수
 */
export async function withDedup<R>(
  key: string,
  fetcher: () => Promise<R>
): Promise<R> {
  const existing = pendingRequests.get(key)
  if (existing) {
    return existing as Promise<R>
  }

  const promise = fetcher()
  pendingRequests.set(key, promise)

  try {
    return await promise
  } finally {
    pendingRequests.delete(key)
  }
}
