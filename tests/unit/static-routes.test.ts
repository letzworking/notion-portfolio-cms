/**
 * 정적 생성 경로 검사 (tests/e2e/support/static-routes.ts)
 *
 * CI의 build 작업(`npm run test:build`)이 "공개 프로젝트 상세가 실제로 미리 만들어졌는가"를 판정하는 함수다.
 * 이 판정이 틀리면 노션 연동이 깨져도 빌드가 녹색으로 보이므로 양성·음성·형식 오류를 모두 고정한다.
 */

import { describe, expect, it } from 'vitest'
import {
  checkGeneratedDetailRoutes,
  extractGeneratedDetailIds,
} from '@tests/e2e/support/static-routes'

const ID_A = 'aaaaaaaa-0000-4000-8000-000000000001'
const ID_B = 'aaaaaaaa-0000-4000-8000-000000000002'
const ID_C = 'aaaaaaaa-0000-4000-8000-000000000003'
const ID_HIDDEN = 'aaaaaaaa-0000-4000-8000-000000000004'

/** Next 빌드가 만드는 prerender-manifest의 모양을 흉내 낸 값 */
function createManifest(routePaths: string[]): unknown {
  return {
    version: 4,
    routes: Object.fromEntries(
      routePaths.map(route => [route, { initialRevalidateSeconds: 300 }])
    ),
    dynamicRoutes: {
      '/projects/[id]': { routeRegex: '^/projects/([^/]+?)(?:/)?$' },
    },
    notFoundRoutes: [],
  }
}

describe('extractGeneratedDetailIds', () => {
  it('상세 경로의 id만 정렬해서 돌려준다', () => {
    const manifest = createManifest([
      '/',
      '/projects',
      `/projects/${ID_C}`,
      `/projects/${ID_A}`,
      '/sitemap.xml',
    ])

    expect(extractGeneratedDetailIds(manifest)).toEqual([ID_A, ID_C])
  })

  it('경계: 상세 경로가 없으면 빈 배열이다', () => {
    expect(
      extractGeneratedDetailIds(createManifest(['/', '/projects']))
    ).toEqual([])
  })

  it('경계: 하위 경로(/projects/<id>/x)와 id 없는 /projects/는 상세로 세지 않는다', () => {
    const manifest = createManifest([
      '/projects/',
      `/projects/${ID_A}/extra`,
      `/projects/${ID_B}`,
    ])

    expect(extractGeneratedDetailIds(manifest)).toEqual([ID_B])
  })

  it('오류: routes가 없거나 객체가 아니면 형식이 바뀐 것으로 보고 예외를 던진다', () => {
    for (const manifest of [
      null,
      undefined,
      'text',
      42,
      [],
      {},
      { routes: null },
      { routes: [] },
      { routes: 'x' },
    ]) {
      expect(() => extractGeneratedDetailIds(manifest)).toThrow(
        'prerender-manifest.json에서 routes 객체를 찾지 못했습니다'
      )
    }
  })
})

describe('checkGeneratedDetailRoutes', () => {
  const manifest = createManifest([
    `/projects/${ID_A}`,
    `/projects/${ID_B}`,
    `/projects/${ID_C}`,
  ])

  it('정상: 기대한 공개 프로젝트가 모두 있고 숨길 프로젝트가 없으면 통과한다', () => {
    const result = checkGeneratedDetailRoutes(
      manifest,
      [ID_A, ID_B, ID_C],
      [ID_HIDDEN]
    )

    expect(result.ok).toBe(true)
    expect(result.generatedIds).toEqual([ID_A, ID_B, ID_C])
    expect(result.missingIds).toEqual([])
    expect(result.unexpectedIds).toEqual([])
  })

  it('오류: 빌드가 상세를 하나도 만들지 못했으면(노션 오류를 삼킨 경우) 실패하고 빠진 id를 알려 준다', () => {
    const result = checkGeneratedDetailRoutes(
      createManifest(['/', '/projects']),
      [ID_A, ID_B, ID_C],
      [ID_HIDDEN]
    )

    expect(result.ok).toBe(false)
    expect(result.missingIds).toEqual([ID_A, ID_B, ID_C])
  })

  it('경계: 하나만 빠져도 실패하고 그 id만 알려 준다', () => {
    const result = checkGeneratedDetailRoutes(
      createManifest([`/projects/${ID_A}`, `/projects/${ID_C}`]),
      [ID_A, ID_B, ID_C],
      []
    )

    expect(result.ok).toBe(false)
    expect(result.missingIds).toEqual([ID_B])
  })

  it('보안: 숨겨야 할 프로젝트가 정적으로 만들어졌으면 실패한다', () => {
    const result = checkGeneratedDetailRoutes(
      createManifest([
        `/projects/${ID_A}`,
        `/projects/${ID_B}`,
        `/projects/${ID_C}`,
        `/projects/${ID_HIDDEN}`,
      ]),
      [ID_A, ID_B, ID_C],
      [ID_HIDDEN]
    )

    expect(result.ok).toBe(false)
    expect(result.unexpectedIds).toEqual([ID_HIDDEN])
    expect(result.missingIds).toEqual([])
  })

  it('경계: 기대 id가 없으면(빈 기대) 아무것도 만들어지지 않아도 통과하지만, 숨길 id 검사는 그대로 동작한다', () => {
    expect(
      checkGeneratedDetailRoutes(createManifest([]), [], [ID_HIDDEN]).ok
    ).toBe(true)
    expect(
      checkGeneratedDetailRoutes(
        createManifest([`/projects/${ID_HIDDEN}`]),
        [],
        [ID_HIDDEN]
      ).ok
    ).toBe(false)
  })

  it('오류: 형식이 다른 manifest는 통과로 처리하지 않고 예외를 던진다', () => {
    expect(() => checkGeneratedDetailRoutes({}, [ID_A], [])).toThrow()
  })
})
