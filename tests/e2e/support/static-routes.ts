/**
 * 빌드가 미리 만든(정적 생성) 상세 경로 검사 (`tests/e2e/build-check.ts`가 쓴다)
 *
 * 상세 페이지의 `generateStaticParams`는 노션 오류를 삼키고 빈 목록을 돌려줘 빌드가 조용히 통과한다.
 * 스텁이 꺼져 있거나 노션 연동이 깨져도 `next build`는 성공하므로, 빌드 산출물의 사전 렌더 목록
 * (`.next/prerender-manifest.json`의 `routes`)에 공개 프로젝트 상세가 실제로 들어 있는지 확인한다.
 * 비공개·AI 아님 프로젝트가 정적으로 만들어졌다면 그것도 보안 문제라 함께 잡는다.
 */

/** 상세 경로 접두사 */
const DETAIL_ROUTE_PREFIX = '/projects/'

/** 정적 생성 경로 검사 결과 */
export interface StaticRouteCheck {
  /** 사전 렌더 목록에 있는 상세 경로의 id (정렬됨) */
  generatedIds: string[]
  /** 있어야 하는데 없는 id */
  missingIds: string[]
  /** 없어야 하는데 있는 id */
  unexpectedIds: string[]
  /** 모두 맞으면 true */
  ok: boolean
}

/**
 * prerender-manifest에서 상세 경로(`/projects/<id>`)의 id를 뽑는다
 * @param manifest - `.next/prerender-manifest.json`을 파싱한 값
 * @throws manifest에 `routes` 객체가 없을 때 (Next 산출물 형식이 바뀐 경우를 알리기 위해 조용히 넘기지 않는다)
 */
export function extractGeneratedDetailIds(manifest: unknown): string[] {
  const routes =
    typeof manifest === 'object' && manifest !== null
      ? (manifest as { routes?: unknown }).routes
      : undefined
  if (typeof routes !== 'object' || routes === null || Array.isArray(routes)) {
    throw new Error(
      'prerender-manifest.json에서 routes 객체를 찾지 못했습니다 (Next.js 빌드 산출물 형식이 바뀌었을 수 있습니다)'
    )
  }

  return Object.keys(routes)
    .filter(route => route.startsWith(DETAIL_ROUTE_PREFIX))
    .map(route => route.slice(DETAIL_ROUTE_PREFIX.length))
    .filter(id => id.length > 0 && !id.includes('/'))
    .sort()
}

/**
 * 정적으로 만들어진 상세 경로가 기대와 같은지 비교한다
 * @param manifest - `.next/prerender-manifest.json`을 파싱한 값
 * @param expectedIds - 반드시 만들어져야 하는 공개 프로젝트 id
 * @param forbiddenIds - 만들어지면 안 되는 id (비공개·AI 아님)
 */
export function checkGeneratedDetailRoutes(
  manifest: unknown,
  expectedIds: readonly string[],
  forbiddenIds: readonly string[]
): StaticRouteCheck {
  const generatedIds = extractGeneratedDetailIds(manifest)
  const generated = new Set(generatedIds)
  const missingIds = expectedIds.filter(id => !generated.has(id))
  const unexpectedIds = forbiddenIds.filter(id => generated.has(id))

  return {
    generatedIds,
    missingIds,
    unexpectedIds,
    ok: missingIds.length === 0 && unexpectedIds.length === 0,
  }
}
