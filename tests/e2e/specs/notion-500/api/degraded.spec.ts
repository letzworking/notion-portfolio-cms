/**
 * 노션 장애 시 HTTP 수준의 동작 (모든 노션 호출이 500)
 * 사이트맵·robots는 노션 없이도 응답해야 하고, 재검증 API는 노션을 부르지 않으므로 계속 동작해야 한다.
 */

import { expect, test } from '@playwright/test'
import { getDetailPath, PROJECT_IDS } from '@tests/e2e/helpers/fixtures'
import { postRevalidate } from '@tests/e2e/helpers/revalidate'

test.describe('노션 장애 중 HTTP 응답', () => {
  test('사이트맵은 오류 없이 정적 주소(홈·목록)만 돌려준다', async ({
    request,
  }) => {
    const response = await request.get('/sitemap.xml')

    expect(response.status()).toBe(200)
    const text = await response.text()
    expect(text).toMatch(/<loc>[^<]*\/<\/loc>/)
    expect(text).toMatch(/<loc>[^<]*\/projects<\/loc>/)
    // 프로젝트 상세 주소는 없다
    expect(text).not.toMatch(/\/projects\/[^<]+<\/loc>/)
  })

  test('robots.txt는 영향이 없다', async ({ request }) => {
    const response = await request.get('/robots.txt')

    expect(response.status()).toBe(200)
    expect(await response.text()).toMatch(/Sitemap:/i)
  })

  test('재검증 API는 노션을 부르지 않으므로 올바른 요청이면 계속 200이다', async ({
    request,
  }) => {
    const response = await postRevalidate(request, {
      ip: '203.0.113.50',
      body: { tag: 'projects' },
    })

    expect(response.status()).toBe(200)
  })

  test('상세: 노션 조회가 실패하면 HTTP 500이고 응답에 내부 정보가 없다', async ({
    request,
  }) => {
    // 200이 아니어야 검색엔진·모니터링이 장애를 알아챈다. 원인(스텁 메시지·오류 코드·스택)은 응답에 나오지 않는다
    const response = await request.get(getDetailPath(PROJECT_IDS.A))

    expect(response.status()).toBe(500)
    const text = await response.text()
    expect(text).not.toContain('의도된 서버 오류')
    expect(text).not.toContain('internal_server_error')
    expect(text).not.toContain('APIResponseError')
    expect(text).not.toMatch(/at\s+\S+\s+\(.*\.js:\d+/)
  })
})
