/**
 * 보안 회귀: 비공개 정보가 어떤 출력 경로로도 나가지 않는다 (MVP 성공 지표 "비공개 노출 0건"의 자동화)
 *
 * `private-props` 시나리오의 스텁은 공개 페이지 하나에 비공개 속성(비고·소스 위치·문서 위치·09 문서·마지막 동기화)을
 * 표식 값과 함께 실어 앱에 보낸다. 앱의 화이트리스트가 막는다면 아래 출력 어디에도 그 값이 없어야 한다.
 * - HTML: 홈·목록·상세·404
 * - RSC 페이로드: 같은 화면을 `RSC: 1` 헤더로 요청해 받는 React 서버 컴포넌트 데이터 (클라이언트 이동 때 내려가는 값)
 * - sitemap.xml·robots.txt
 * - 클라이언트 JS 번들: 서버 전용 변수 값이 브라우저로 내려가지 않는지
 * 스캔이 빈 응답을 보고 통과하지 않도록, 스텁 데이터가 실제로 앱을 거쳐 화면에 나온다는 사실(주입 프로젝트의 제목)도 함께 단언한다.
 * 브라우저가 필요 없어 `api` 프로젝트에서 한 번만 실행된다.
 */

import { expect, test, type APIRequestContext } from '@playwright/test'
import {
  getDetailPath,
  HIDDEN_TITLES,
  PROJECT_IDS,
  PROJECT_TITLES,
  UNKNOWN_ID,
} from '@tests/e2e/helpers/fixtures'
import { BUNDLE_LEAK_KINDS, expectNoLeaks } from '@tests/e2e/helpers/security'

/** 방문자에게 200으로 보여 주는 화면 */
const PUBLIC_PATHS = [
  '/',
  '/projects',
  getDetailPath(PROJECT_IDS.A),
  getDetailPath(PROJECT_IDS.B),
  getDetailPath(PROJECT_IDS.C),
  getDetailPath(PROJECT_IDS.INJECTED),
]

/** 404로 응답해야 하는 화면 (비공개·AI 아님·없는 id·없는 경로) */
const NOT_FOUND_PATHS = [
  getDetailPath(PROJECT_IDS.PRIVATE_AI),
  getDetailPath(PROJECT_IDS.NOT_AI),
  getDetailPath(UNKNOWN_ID),
  '/this-page-does-not-exist',
]

/** 응답 한 건 */
interface TextResponse {
  status: number
  contentType: string
  text: string
}

/** 경로를 요청해 상태·종류·본문을 돌려준다 (404도 오류로 던지지 않는다) */
async function fetchText(
  request: APIRequestContext,
  path: string,
  headers: Record<string, string> = {}
): Promise<TextResponse> {
  const response = await request.get(path, { headers })
  return {
    status: response.status(),
    contentType: response.headers()['content-type'] ?? '',
    text: await response.text(),
  }
}

/** 어떤 응답에도 나오면 안 되는 것: 비공개·AI 아님 프로젝트의 제목 */
function expectNoHiddenTitles(text: string, label: string): void {
  for (const title of HIDDEN_TITLES) {
    expect(text, `${label}에 "${title}"가 나옴`).not.toContain(title)
  }
}

test.describe('스캔이 실제 데이터를 본다 (빈 검증 방지)', () => {
  test('비공개 속성이 실린 공개 프로젝트가 목록과 상세에 제목·공개 필드로 나온다', async ({
    request,
  }) => {
    const list = await fetchText(request, '/projects')
    const detail = await fetchText(request, getDetailPath(PROJECT_IDS.INJECTED))

    expect(list.status).toBe(200)
    expect(list.text).toContain(PROJECT_TITLES.INJECTED)
    expect(detail.status).toBe(200)
    expect(detail.text).toContain(PROJECT_TITLES.INJECTED)
  })

  test('RSC 요청은 실제로 React 서버 컴포넌트 페이로드를 돌려준다', async ({
    request,
  }) => {
    const rsc = await fetchText(request, '/projects', { RSC: '1' })

    expect(rsc.status).toBe(200)
    expect(rsc.contentType).toContain('text/x-component')
    // HTML이 아니라 페이로드이고, 안에 주입 프로젝트의 공개 필드가 들어 있다
    expect(rsc.text).not.toContain('<!DOCTYPE html>')
    expect(rsc.text).toContain(PROJECT_TITLES.INJECTED)
  })
})

test.describe('HTML', () => {
  for (const path of PUBLIC_PATHS) {
    test(`${path}: 200이고 비공개 정보·숨겨야 할 프로젝트가 없다`, async ({
      request,
    }) => {
      const { status, text } = await fetchText(request, path)

      expect(status).toBe(200)
      expectNoLeaks(text, path)
      expectNoHiddenTitles(text, path)
      // 숨겨야 할 프로젝트의 id가 링크·데이터로 나오지도 않는다
      expect(text).not.toContain(PROJECT_IDS.PRIVATE_AI)
      expect(text).not.toContain(PROJECT_IDS.NOT_AI)
    })
  }

  for (const path of NOT_FOUND_PATHS) {
    test(`${path}: 404이고 비공개 정보·숨겨야 할 프로젝트의 제목이 없다`, async ({
      request,
    }) => {
      const { status, text } = await fetchText(request, path)

      expect(status).toBe(404)
      expectNoLeaks(text, path)
      expectNoHiddenTitles(text, path)
    })
  }
})

test.describe('RSC 페이로드', () => {
  for (const path of PUBLIC_PATHS) {
    test(`${path}: 페이로드에 비공개 정보·숨겨야 할 프로젝트가 없다`, async ({
      request,
    }) => {
      const { status, contentType, text } = await fetchText(request, path, {
        RSC: '1',
      })

      expect(status).toBe(200)
      expect(contentType).toContain('text/x-component')
      expectNoLeaks(text, `${path} (RSC)`)
      expectNoHiddenTitles(text, `${path} (RSC)`)
      expect(text).not.toContain(PROJECT_IDS.PRIVATE_AI)
      expect(text).not.toContain(PROJECT_IDS.NOT_AI)
    })
  }

  for (const path of NOT_FOUND_PATHS) {
    test(`${path}: 404 응답의 페이로드에도 비공개 정보가 없다`, async ({
      request,
    }) => {
      const { status, text } = await fetchText(request, path, { RSC: '1' })

      expect(status).toBe(404)
      expectNoLeaks(text, `${path} (RSC)`)
      expectNoHiddenTitles(text, `${path} (RSC)`)
    })
  }
})

test.describe('sitemap.xml · robots.txt', () => {
  test('사이트맵은 공개 프로젝트만 담고 비공개·AI 아님 id는 없다', async ({
    request,
  }) => {
    const { status, contentType, text } = await fetchText(
      request,
      '/sitemap.xml'
    )

    expect(status).toBe(200)
    expect(contentType).toContain('xml')
    // 공개 프로젝트(주입된 것 포함)는 모두 있다
    for (const id of [
      PROJECT_IDS.A,
      PROJECT_IDS.B,
      PROJECT_IDS.C,
      PROJECT_IDS.INJECTED,
    ]) {
      expect(text, id).toContain(`/projects/${id}`)
    }
    // 숨겨야 할 프로젝트는 없다
    expect(text).not.toContain(PROJECT_IDS.PRIVATE_AI)
    expect(text).not.toContain(PROJECT_IDS.NOT_AI)
    expectNoLeaks(text, '/sitemap.xml')
  })

  test('robots.txt에 사이트맵 위치가 있고 비공개 정보는 없다', async ({
    request,
  }) => {
    const { status, text } = await fetchText(request, '/robots.txt')

    expect(status).toBe(200)
    expect(text).toMatch(/Sitemap:\s*\S+\/sitemap\.xml/i)
    expectNoLeaks(text, '/robots.txt')
  })
})

test.describe('클라이언트 JS 번들', () => {
  test('브라우저로 내려가는 스크립트에 서버 전용 변수 값·토큰·비공개 표식이 없다', async ({
    request,
  }) => {
    // 주요 화면(홈·목록·상세·404)이 불러오는 스크립트를 HTML에서 모은다
    const pages = [
      '/',
      '/projects',
      getDetailPath(PROJECT_IDS.INJECTED),
      '/this-page-does-not-exist',
    ]
    const scriptPaths = new Set<string>()
    for (const path of pages) {
      const { text } = await fetchText(request, path)
      for (const match of text.matchAll(
        /["'(](\/_next\/static\/[^"')\s]+\.js[^"')\s]*)/g
      )) {
        scriptPaths.add(match[1])
      }
    }
    // 스크립트를 하나도 못 찾았는데 통과하는 일을 막는다
    expect(scriptPaths.size).toBeGreaterThan(3)

    let scannedBytes = 0
    for (const scriptPath of scriptPaths) {
      const { status, text } = await fetchText(request, scriptPath)
      expect(status, scriptPath).toBe(200)
      scannedBytes += text.length
      expectNoLeaks(text, scriptPath, BUNDLE_LEAK_KINDS)
    }
    expect(scannedBytes).toBeGreaterThan(10_000)
  })
})
