/**
 * 노션 응답 픽스처 로더 (단위 테스트·E2E 스텁 서버 공용)
 *
 * 실제 노션 응답 구조를 따르되 모든 값은 가공된 가짜다.
 * - 토큰·실제 page id·로컬 경로·실제 비공개 속성 값을 넣지 않는다.
 * - 예외: `private-props-injected`는 화이트리스트가 막는지 검증하려고 비공개 속성을
 *   의도적으로 담고, 값은 `PRIVATE_SENTINEL`로 시작하는 표식 문자열만 쓴다.
 *
 * JSON은 정적 import로 읽는다 (Vitest·Playwright 모두 동작하고 별도 파일 경로 처리가 필요 없다).
 * 반환값은 복제본이라 테스트에서 자유롭게 수정해도 다른 테스트에 영향이 없다.
 */

import type { BlockObjectResponse } from '@notionhq/client/build/src/api-endpoints'
import type { NotionPage } from '@/types/notion'
import childrenByParent from './blocks/children-by-parent.json'
import coverFallback from './pages/cover-fallback.json'
import invalidMissingStatus from './pages/invalid-missing-status.json'
import invalidMissingTitle from './pages/invalid-missing-title.json'
import privatePropsInjected from './pages/private-props-injected.json'
import publishedFeatured from './pages/published-featured.json'
import publishedFileImage from './pages/published-file-image.json'
import publishedNoCover from './pages/published-no-cover.json'
import publishedNotAi from './pages/published-not-ai.json'
import unknownStatus from './pages/unknown-status.json'
import unpublishedAi from './pages/unpublished-ai.json'
import unsafeLinkAndImage from './pages/unsafe-link-and-image.json'

const PAGE_FIXTURES = {
  // 공개 대상 3건 (카테고리 AI + 공개, 변환 성공)
  'published-featured': publishedFeatured,
  'published-file-image': publishedFileImage,
  'published-no-cover': publishedNoCover,
  // 공개 조건 경계
  'unpublished-ai': unpublishedAi,
  'published-not-ai': publishedNotAi,
  // 필수 필드 누락 (변환 시 건너뜀)
  'invalid-missing-title': invalidMissingTitle,
  'invalid-missing-status': invalidMissingStatus,
  // 값 경계
  'unknown-status': unknownStatus,
  'unsafe-link-and-image': unsafeLinkAndImage,
  'cover-fallback': coverFallback,
  // 비공개 속성 주입 (의도적 예외)
  'private-props-injected': privatePropsInjected,
} as const

export type NotionPageFixtureName = keyof typeof PAGE_FIXTURES

/** 모든 페이지 픽스처 이름 */
export const NOTION_PAGE_FIXTURE_NAMES = Object.keys(
  PAGE_FIXTURES
) as NotionPageFixtureName[]

/** 공개 대상 3건 (변환에 성공하는 기본 프로젝트) */
export const PUBLISHED_FIXTURE_NAMES = [
  'published-featured',
  'published-file-image',
  'published-no-cover',
] as const satisfies readonly NotionPageFixtureName[]

/** 사이트에 노출되면 안 되는 노션 속성명 (원본 DB의 내부 관리용 속성) */
export const PRIVATE_PROPERTY_NAMES = [
  '비고',
  '소스 위치',
  '문서 위치',
  '09 문서',
  '마지막 동기화',
] as const

/** 비공개 속성 주입 픽스처의 값에 쓰이는 표식 (결과에 이 문자열이 있으면 유출) */
export const PRIVATE_SENTINEL = 'PRIVATE-SENTINEL'

/** 비공개 속성이 의도적으로 들어 있어 안전성 검사에서 예외로 다루는 픽스처 */
export const PRIVATE_INJECTION_FIXTURE_NAME =
  'private-props-injected' satisfies NotionPageFixtureName

/** 페이지 픽스처 하나를 복제해서 반환 */
export function loadNotionPage(name: NotionPageFixtureName): NotionPage {
  return structuredClone(PAGE_FIXTURES[name]) as unknown as NotionPage
}

/** 모든 페이지 픽스처 (노션 data source 쿼리 응답의 results 대용) */
export function loadAllNotionPages(): NotionPage[] {
  return NOTION_PAGE_FIXTURE_NAMES.map(loadNotionPage)
}

/** 부모 id(페이지 또는 블록) → 자식 블록 목록 전체 (`blocks.children.list` 응답 대용) */
export function loadBlockChildrenMap(): Record<string, BlockObjectResponse[]> {
  return structuredClone(childrenByParent) as unknown as Record<
    string,
    BlockObjectResponse[]
  >
}

/** 부모 id의 자식 블록 목록 (픽스처에 없는 부모는 빈 배열) */
export function loadBlockChildren(parentId: string): BlockObjectResponse[] {
  return loadBlockChildrenMap()[parentId] ?? []
}
