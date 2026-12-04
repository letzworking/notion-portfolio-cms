/**
 * 상태·라우팅: 접근할 수 없는 상세와 없는 경로는 HTTP 404 상태 코드와 404 화면을 돌려준다.
 *
 * 상태 코드를 따로 검사하는 이유: 화면만 404처럼 보이고 응답은 200이면(스트리밍이 먼저 시작되는 경우 등)
 * 검색엔진이 존재하지 않는 주소를 색인한다. 비공개 id와 존재하지 않는 id는 응답이 같아야
 * 공개 여부를 추측할 수 없다.
 */

import { expect, test, type Page } from '@playwright/test'
import {
  getDetailPath,
  PROJECT_IDS,
  PROJECT_TITLES,
  UNKNOWN_ID,
} from '@tests/e2e/helpers/fixtures'

/** 상세 경로로 들어갔을 때 404가 되어야 하는 경우 */
const NOT_VISIBLE_DETAIL_CASES = [
  { name: '비공개 id (카테고리 AI, 공개 해제)', id: PROJECT_IDS.PRIVATE_AI },
  { name: 'AI가 아닌 공개 프로젝트 id', id: PROJECT_IDS.NOT_AI },
  { name: '형식은 정상이지만 없는 id', id: UNKNOWN_ID },
  { name: '형식 오류 id', id: 'not-a-valid-id' },
  { name: '아주 긴 id', id: 'a'.repeat(300) },
  {
    name: '특수문자가 섞인 id',
    id: encodeURIComponent('<script>alert(1)</script>'),
  },
] as const

/**
 * 모든 robots 메타가 noindex인지 확인한다.
 * 상세 404는 Next가 붙이는 noindex와 `generateMetadata`의 noindex가 겹쳐 같은 태그가 둘 나온다 (내용이 같아 동작에는 문제없음).
 */
async function expectNoIndex(page: Page): Promise<void> {
  const contents = await page
    .locator('meta[name="robots"]')
    .evaluateAll(elements =>
      elements.map(element => element.getAttribute('content') ?? '')
    )
  expect(contents.length).toBeGreaterThan(0)
  for (const content of contents) {
    expect(content).toContain('noindex')
  }
}

test.describe('상세 404', () => {
  for (const { name, id } of NOT_VISIBLE_DETAIL_CASES) {
    test(`${name}: HTTP 404와 404 화면, 검색 제외(noindex)`, async ({
      page,
    }) => {
      const response = await page.goto(getDetailPath(id))

      expect(response?.status()).toBe(404)
      await expect(
        page.getByRole('heading', { name: '프로젝트를 찾을 수 없습니다' })
      ).toBeVisible()
      await expect(
        page.getByText('존재하지 않거나 공개되지 않은 프로젝트입니다.')
      ).toBeVisible()
      await expectNoIndex(page)
      // 돌아갈 길이 있다
      await expect(
        page.getByRole('link', { name: '프로젝트 목록' }).first()
      ).toBeVisible()
      await expect(page.getByRole('link', { name: '홈으로' })).toBeVisible()
    })
  }

  test('보안: 비공개 id의 404는 존재하지 않는 id의 404와 화면이 같아 공개 여부를 알 수 없다', async ({
    page,
  }) => {
    await page.goto(getDetailPath(PROJECT_IDS.PRIVATE_AI))
    const privateMain = await page.locator('main').innerText()
    await page.goto(getDetailPath(UNKNOWN_ID))
    const unknownMain = await page.locator('main').innerText()

    expect(privateMain).toBe(unknownMain)
    // 비공개 프로젝트의 제목은 어디에도 나오지 않는다
    expect(privateMain).not.toContain(PROJECT_TITLES.PRIVATE_AI)
  })

  test('404 화면의 이동 링크가 동작한다', async ({ page }) => {
    await page.goto(getDetailPath(UNKNOWN_ID))
    await page.getByRole('link', { name: '프로젝트 목록' }).first().click()
    await expect(page).toHaveURL(/\/projects$/)

    await page.goto(getDetailPath(UNKNOWN_ID))
    await page.getByRole('link', { name: '홈으로' }).click()
    await expect(page).toHaveURL(/\/$/)
  })
})

test.describe('없는 경로 404', () => {
  for (const path of [
    '/this-page-does-not-exist',
    '/projects/a/b',
    '/api/nope',
  ]) {
    test(`${path}: HTTP 404`, async ({ request }) => {
      const response = await request.get(path)
      expect(response.status()).toBe(404)
    })
  }

  test('없는 경로의 화면: 전역 404 안내와 홈·목록 이동, 검색 제외', async ({
    page,
  }) => {
    const response = await page.goto('/this-page-does-not-exist')

    expect(response?.status()).toBe(404)
    await expect(
      page.getByRole('heading', { name: '페이지를 찾을 수 없습니다' })
    ).toBeVisible()
    await expectNoIndex(page)
    await expect(page.getByRole('link', { name: '홈으로' })).toBeVisible()
    await expect(
      page.getByRole('link', { name: '프로젝트 목록' }).first()
    ).toBeVisible()
    // 공용 헤더가 유지된다
    await expect(
      page.getByRole('navigation', { name: '주 메뉴' })
    ).toBeVisible()
  })
})

test.describe('정상 응답', () => {
  test('공개 프로젝트 상세는 HTTP 200이다 (노션 스텁이 꺼져 있으면 여기서 드러난다)', async ({
    request,
  }) => {
    // 상세의 정적 경로 생성(`generateStaticParams`)은 노션 오류를 삼켜 빌드가 조용히 통과하므로,
    // 공개 프로젝트가 실제로 200으로 서빙되는지 직접 확인한다
    for (const id of [PROJECT_IDS.A, PROJECT_IDS.B, PROJECT_IDS.C]) {
      const response = await request.get(getDetailPath(id))
      expect(response.status(), `${getDetailPath(id)}`).toBe(200)
    }
  })

  test('상세와 목록은 알 수 없는 쿼리가 붙어도 정상 응답이다', async ({
    request,
  }) => {
    for (const path of [
      `${getDetailPath(PROJECT_IDS.A)}?status=zzz&utm_source=test`,
      '/projects?utm_source=test&unknown=1',
      '/?ref=abc',
    ]) {
      expect((await request.get(path)).status(), path).toBe(200)
    }
  })
})
