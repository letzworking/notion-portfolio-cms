/**
 * 재검증 API 규약 (`POST /api/revalidate`, F010)
 *
 * 처리 순서: rate limit(429) → 시크릿(401) → 본문 크기·형식·허용 목록(400) → 재검증(200).
 * 모든 응답은 `Cache-Control: no-store`이고, 입력값은 응답에 되돌려 주지 않는다.
 * rate limit은 클라이언트 주소별(분당 10회)이라 테스트마다 다른 가짜 주소를 써서 서로 간섭하지 않게 한다.
 * 429 테스트도 자기 전용 주소만 소진하므로 다른 테스트와 격리된다 (`helpers/revalidate.ts`).
 * 브라우저가 필요 없어 `api` 프로젝트에서 한 번만 실행된다.
 */

import { expect, test, type APIResponse } from '@playwright/test'
import { PROJECT_IDS } from '@tests/e2e/helpers/fixtures'
import {
  postRevalidate,
  REVALIDATE_PATH,
  VALID_SECRET,
} from '@tests/e2e/helpers/revalidate'

/** 테스트마다 다른 가짜 클라이언트 주소 (문서용 예약 대역) */
const IP = {
  noSecret: '203.0.113.11',
  wrongSecret: '203.0.113.12',
  secretInQuery: '203.0.113.13',
  bearer: '203.0.113.14',
  shortSecret: '203.0.113.15',
  emptyBody: '203.0.113.21',
  notJson: '203.0.113.22',
  badTag: '203.0.113.23',
  badPath: '203.0.113.24',
  unknownField: '203.0.113.25',
  noFields: '203.0.113.26',
  oversize: '203.0.113.27',
  sizeBoundary: '203.0.113.28',
  okTag: '203.0.113.31',
  okPath: '203.0.113.32',
  okBoth: '203.0.113.33',
  okProjectTag: '203.0.113.34',
  limited: '203.0.113.90',
  other: '203.0.113.91',
} as const

/** 응답 본문 (JSON) */
async function readJson(
  response: APIResponse
): Promise<Record<string, unknown>> {
  return (await response.json()) as Record<string, unknown>
}

/** 캐시되면 안 되는 응답인지 확인 */
function expectNoStore(response: APIResponse): void {
  expect(response.headers()['cache-control']).toBe('no-store')
}

test.describe('인증 (401)', () => {
  test('시크릿 헤더가 없으면 401', async ({ request }) => {
    const response = await postRevalidate(request, {
      ip: IP.noSecret,
      secret: null,
      body: { tag: 'projects' },
    })

    expect(response.status()).toBe(401)
    expect(await readJson(response)).toEqual({
      ok: false,
      error: 'UNAUTHORIZED',
    })
    expectNoStore(response)
  })

  test('시크릿이 틀리면 401이고, 보낸 값을 응답에 되돌려 주지 않는다', async ({
    request,
  }) => {
    const wrong = 'wrong-secret-value-0123456789'
    const response = await postRevalidate(request, {
      ip: IP.wrongSecret,
      secret: wrong,
      body: { tag: 'projects' },
    })

    expect(response.status()).toBe(401)
    expect(await response.text()).not.toContain(wrong)
    expectNoStore(response)
  })

  test('길이가 다른 짧은 시크릿도 같은 401이다 (길이로 추측할 수 없다)', async ({
    request,
  }) => {
    const response = await postRevalidate(request, {
      ip: IP.shortSecret,
      secret: 'x',
      body: { tag: 'projects' },
    })

    expect(response.status()).toBe(401)
    expect(await readJson(response)).toEqual({
      ok: false,
      error: 'UNAUTHORIZED',
    })
  })

  test('보안: 시크릿을 쿼리 문자열로 보내면 인정하지 않는다 (주소·로그에 남지 않게)', async ({
    request,
  }) => {
    const response = await postRevalidate(request, {
      ip: IP.secretInQuery,
      secret: null,
      body: { tag: 'projects' },
      query: `?secret=${VALID_SECRET}&x-revalidate-secret=${VALID_SECRET}`,
    })

    expect(response.status()).toBe(401)
    expectNoStore(response)
  })

  test('Authorization: Bearer로 보낸 올바른 시크릿도 인정한다', async ({
    request,
  }) => {
    const response = await postRevalidate(request, {
      ip: IP.bearer,
      secret: null,
      headers: { authorization: `Bearer ${VALID_SECRET}` },
      body: { tag: 'projects' },
    })

    expect(response.status()).toBe(200)
    expectNoStore(response)
  })
})

test.describe('입력 검증 (400)', () => {
  test('본문이 비어 있으면 400', async ({ request }) => {
    const response = await postRevalidate(request, {
      ip: IP.emptyBody,
      body: '',
    })

    expect(response.status()).toBe(400)
    expect(await readJson(response)).toMatchObject({
      ok: false,
      error: 'INVALID_REQUEST',
    })
    expectNoStore(response)
  })

  test('JSON이 아니면 400', async ({ request }) => {
    const response = await postRevalidate(request, {
      ip: IP.notJson,
      body: '{tag: projects',
    })

    expect(response.status()).toBe(400)
    expectNoStore(response)
  })

  test('허용 목록 밖의 태그는 400이고 잘못된 값을 응답에 되돌려 주지 않는다', async ({
    request,
  }) => {
    const bad = 'secret-internal-tag-xyz'
    const response = await postRevalidate(request, {
      ip: IP.badTag,
      body: { tag: bad },
    })

    expect(response.status()).toBe(400)
    const text = await response.text()
    expect(text).toContain('tag')
    expect(text).not.toContain(bad)
    expectNoStore(response)
  })

  test('허용 목록 밖의 경로(관리자·상위 경로 이동·끝 슬래시)는 400', async ({
    request,
  }) => {
    for (const path of ['/admin', '/projects/../api', '/projects/']) {
      const response = await postRevalidate(request, {
        ip: IP.badPath,
        body: { path },
      })
      expect(response.status(), path).toBe(400)
      expectNoStore(response)
    }
  })

  test('알 수 없는 필드는 400이고 필드 이름도 되돌려 주지 않는다', async ({
    request,
  }) => {
    const response = await postRevalidate(request, {
      ip: IP.unknownField,
      body: { tag: 'projects', internalDebugFlag: true },
    })

    expect(response.status()).toBe(400)
    expect(await response.text()).not.toContain('internalDebugFlag')
  })

  test('tag와 path가 모두 없으면 400', async ({ request }) => {
    const response = await postRevalidate(request, {
      ip: IP.noFields,
      body: {},
    })

    expect(response.status()).toBe(400)
  })

  test('경계: 본문이 정확히 1024바이트면 처리하고, 1025바이트부터는 400', async ({
    request,
  }) => {
    const base = '{"tag":"projects"}'
    const exact = base + ' '.repeat(1024 - Buffer.byteLength(base))
    const over = exact + ' '

    expect(Buffer.byteLength(exact)).toBe(1024)
    const ok = await postRevalidate(request, {
      ip: IP.sizeBoundary,
      body: exact,
    })
    expect(ok.status()).toBe(200)

    const tooLarge = await postRevalidate(request, {
      ip: IP.sizeBoundary,
      body: over,
    })
    expect(tooLarge.status()).toBe(400)
    expectNoStore(tooLarge)
  })

  test('1KB를 훨씬 넘는 본문은 400', async ({ request }) => {
    const response = await postRevalidate(request, {
      ip: IP.oversize,
      body: { tag: 'projects', padding: 'x'.repeat(5000) },
    })

    expect(response.status()).toBe(400)
    expectNoStore(response)
  })
})

test.describe('성공 (200)', () => {
  test('태그 재검증: 요청한 태그만 알려 준다', async ({ request }) => {
    const response = await postRevalidate(request, {
      ip: IP.okTag,
      body: { tag: 'projects' },
    })

    expect(response.status()).toBe(200)
    const body = await readJson(response)
    expect(body).toMatchObject({
      ok: true,
      revalidated: { tags: ['projects'], paths: [] },
    })
    expect(Number.isNaN(Date.parse(String(body.at)))).toBe(false)
    expectNoStore(response)
  })

  test('경로 재검증', async ({ request }) => {
    const response = await postRevalidate(request, {
      ip: IP.okPath,
      body: { path: '/projects' },
    })

    expect(response.status()).toBe(200)
    expect(await readJson(response)).toMatchObject({
      ok: true,
      revalidated: { tags: [], paths: ['/projects'] },
    })
    expectNoStore(response)
  })

  test('태그와 경로를 함께 보낼 수 있다', async ({ request }) => {
    const response = await postRevalidate(request, {
      ip: IP.okBoth,
      body: { tag: 'projects', path: '/' },
    })

    expect(response.status()).toBe(200)
    expect(await readJson(response)).toMatchObject({
      revalidated: { tags: ['projects'], paths: ['/'] },
    })
  })

  test('프로젝트 하나의 태그(project:{id})도 허용한다', async ({ request }) => {
    const response = await postRevalidate(request, {
      ip: IP.okProjectTag,
      body: { tag: `project:${PROJECT_IDS.A}` },
    })

    expect(response.status()).toBe(200)
    expectNoStore(response)
  })
})

test.describe('메서드', () => {
  for (const method of ['GET', 'PUT', 'PATCH', 'DELETE']) {
    test(`${method}는 405이고 허용 메서드(POST)를 알린다`, async ({
      request,
    }) => {
      const response = await request.fetch(REVALIDATE_PATH, { method })

      expect(response.status()).toBe(405)
      expect(response.headers()['allow']).toBe('POST')
      expect(await readJson(response)).toEqual({
        ok: false,
        error: 'METHOD_NOT_ALLOWED',
      })
      expectNoStore(response)
    })
  }

  test('OPTIONS는 204로 허용 메서드만 알리고 다른 출처의 브라우저 호출은 허용하지 않는다', async ({
    request,
  }) => {
    const response = await request.fetch(REVALIDATE_PATH, {
      method: 'OPTIONS',
      headers: { origin: 'https://other.example.com' },
    })

    expect(response.status()).toBe(204)
    expect(response.headers()['allow']).toBe('POST, OPTIONS')
    expect(response.headers()['access-control-allow-origin']).toBeUndefined()
    expectNoStore(response)
  })
})

test.describe('요청 제한 (429, 전용 주소로 격리)', () => {
  test('같은 주소에서 분당 10회를 넘기면 429이고, 올바른 시크릿도 막으며, 다른 주소는 영향이 없다', async ({
    request,
  }) => {
    // 시크릿 추측을 가정한 틀린 시크릿 10회: 모두 인증 단계에서 401
    for (let attempt = 1; attempt <= 10; attempt += 1) {
      const response = await postRevalidate(request, {
        ip: IP.limited,
        secret: `guess-${attempt}-0123456789abcdef`,
        body: { tag: 'projects' },
      })
      expect(response.status(), `${attempt}번째 시도`).toBe(401)
    }

    // 11번째부터는 429 (rate limit이 인증보다 먼저라 시크릿 추측도 제한된다)
    const limited = await postRevalidate(request, {
      ip: IP.limited,
      secret: 'guess-11-0123456789abcdef',
      body: { tag: 'projects' },
    })
    expect(limited.status()).toBe(429)
    expect(await readJson(limited)).toEqual({
      ok: false,
      error: 'TOO_MANY_REQUESTS',
    })
    const retryAfter = Number(limited.headers()['retry-after'])
    expect(Number.isInteger(retryAfter)).toBe(true)
    expect(retryAfter).toBeGreaterThanOrEqual(1)
    expect(retryAfter).toBeLessThanOrEqual(60)
    expectNoStore(limited)

    // 올바른 시크릿이어도 제한 중에는 처리하지 않는다
    const correctButLimited = await postRevalidate(request, {
      ip: IP.limited,
      body: { tag: 'projects' },
    })
    expect(correctButLimited.status()).toBe(429)

    // 다른 주소는 영향이 없다
    const other = await postRevalidate(request, {
      ip: IP.other,
      body: { tag: 'projects' },
    })
    expect(other.status()).toBe(200)
  })
})
