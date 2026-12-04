/**
 * 보안 응답 헤더: 모든 응답에 클릭재킹·MIME 스니핑 방어 헤더가 붙는다.
 *
 * v1 Task 015 보안 회귀의 "`X-Frame-Options: DENY`로 iframe 삽입이 차단됨" 확인을 자동화한다
 * (v1에서는 측정 중 iframe이 막히는 것을 보고 부수적으로 확인했을 뿐 반복 실행 가능한 검사가 없었다).
 * 헤더는 `next.config.ts`의 `headers()`가 모든 경로에 붙이며, 페이지·404·정적 파일·API 응답에 모두 적용돼야 한다.
 */

import { expect, test } from '@playwright/test'
import { getDetailPath, PROJECT_IDS } from '@tests/e2e/helpers/fixtures'

/** 기대하는 보안 헤더 (이름은 소문자로 비교) */
const EXPECTED_HEADERS = {
  'x-frame-options': 'DENY',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'origin-when-cross-origin',
} as const

/** 헤더가 붙어야 하는 경로 (페이지·상세·404·정적 파일·API) */
const PATHS = [
  '/',
  '/projects',
  getDetailPath(PROJECT_IDS.A),
  '/this-page-does-not-exist',
  '/robots.txt',
  '/sitemap.xml',
  '/api/revalidate',
] as const

test.describe('보안 응답 헤더', () => {
  for (const path of PATHS) {
    test(`${path}: X-Frame-Options·nosniff·Referrer-Policy가 붙는다`, async ({
      request,
    }) => {
      // `/api/revalidate`는 GET이 405지만 헤더는 상태와 무관하게 붙어야 한다
      const response = await request.get(path)
      const headers = response.headers()

      for (const [name, value] of Object.entries(EXPECTED_HEADERS)) {
        expect(headers[name], `${path}의 ${name}`).toBe(value)
      }
    })
  }
})
