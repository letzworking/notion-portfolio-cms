/**
 * 방문자 여정: 홈 → 대표 카드 → 상세 → 외부 링크, 홈 → 목록 → 상세 → 이전/다음 연속 이동
 * 기대값은 `tests/fixtures/notion` 픽스처의 변환 결과다 (A: 대표·완료, B: 운영중, C: 진행중, 최근 수정 순 A → B → C).
 * 외부 링크는 속성만 확인하고 실제로 열지 않는다 (예시 주소로 네트워크 요청이 나가지 않게).
 */

import { expect, test, type Locator, type Page } from '@playwright/test'
import {
  getDetailPath,
  PROJECT_IDS,
  PROJECT_TITLES,
} from '@tests/e2e/helpers/fixtures'

/** 상세 하단의 이전/다음 이동 영역 */
function getPager(page: Page): Locator {
  return page.getByRole('navigation', { name: '프로젝트 이동' })
}

/** 프로젝트 카드 링크 (카드 전체가 링크이고 접근 가능한 이름은 제목이다) */
function getCard(page: Page, title: string): Locator {
  return page.getByRole('link', { name: title, exact: true })
}

test.describe('방문자 여정: 홈 → 상세', () => {
  test('홈의 대표 카드를 한 번 눌러 상세에 도달한다', async ({ page }) => {
    await page.goto('/')
    await getCard(page, PROJECT_TITLES.A).click()

    await expect(page).toHaveURL(new RegExp(`${getDetailPath(PROJECT_IDS.A)}$`))
    await expect(
      page.getByRole('heading', { level: 1, name: PROJECT_TITLES.A })
    ).toBeVisible()
  })

  test('홈 → 목록 → 상세: 클릭 2번 이내에 원하는 프로젝트에 도달한다', async ({
    page,
  }) => {
    let clicks = 0

    await page.goto('/')
    await page.getByRole('link', { name: '프로젝트 보기', exact: true }).click()
    clicks += 1
    await expect(page).toHaveURL(/\/projects$/)

    await getCard(page, PROJECT_TITLES.C).click()
    clicks += 1
    await expect(page).toHaveURL(new RegExp(`${getDetailPath(PROJECT_IDS.C)}$`))
    await expect(
      page.getByRole('heading', { level: 1, name: PROJECT_TITLES.C })
    ).toBeVisible()

    expect(clicks).toBeLessThanOrEqual(2)
  })
})

test.describe('상세에서 목록으로 복귀', () => {
  test('상세의 "프로젝트 목록" 링크로 목록에 돌아오면 공개 3건이 모두 보인다', async ({
    page,
  }) => {
    await page.goto(getDetailPath(PROJECT_IDS.B))
    await page.getByRole('link', { name: '프로젝트 목록' }).first().click()

    await expect(page).toHaveURL(/\/projects$/)
    for (const title of [
      PROJECT_TITLES.A,
      PROJECT_TITLES.B,
      PROJECT_TITLES.C,
    ]) {
      await expect(getCard(page, title)).toBeVisible()
    }
  })
})

test.describe('홈의 목록 이동', () => {
  test('대표 섹션의 "프로젝트 전체 보기"가 목록으로 이동한다', async ({
    page,
  }) => {
    await page.goto('/')
    await page.getByRole('link', { name: '프로젝트 전체 보기' }).click()

    await expect(page).toHaveURL(/\/projects$/)
    await expect(
      page.getByRole('heading', { level: 1, name: '프로젝트' })
    ).toBeVisible()
  })
})

test.describe('상세의 외부 링크', () => {
  test('A: GitHub 링크는 새 탭으로 열리고 rel에 noopener noreferrer가 있다', async ({
    page,
  }) => {
    await page.goto(getDetailPath(PROJECT_IDS.A))

    const link = page
      .getByRole('list', { name: '외부 링크' })
      .getByRole('link', { name: /GitHub/ })
    await expect(link).toHaveAttribute(
      'href',
      'https://github.com/example/sample-a'
    )
    await expect(link).toHaveAttribute('target', '_blank')
    await expect(link).toHaveAttribute('rel', /\bnoopener\b/)
    await expect(link).toHaveAttribute('rel', /\bnoreferrer\b/)
    // 새 탭에서 열린다는 사실을 보조기기에도 알린다
    await expect(link).toContainText('새 탭에서 열림')
  })

  test('B: 데모 링크도 같은 속성을 가진다', async ({ page }) => {
    await page.goto(getDetailPath(PROJECT_IDS.B))

    const link = page
      .getByRole('list', { name: '외부 링크' })
      .getByRole('link', { name: /사이트 방문/ })
    await expect(link).toHaveAttribute(
      'href',
      'https://demo.example.com/sample-b'
    )
    await expect(link).toHaveAttribute('target', '_blank')
    await expect(link).toHaveAttribute('rel', /\bnoopener\b/)
    await expect(link).toHaveAttribute('rel', /\bnoreferrer\b/)
  })

  test('경계: 링크가 없는 프로젝트(C)에는 외부 링크 영역이 없다', async ({
    page,
  }) => {
    await page.goto(getDetailPath(PROJECT_IDS.C))

    await expect(
      page.getByRole('heading', { level: 1, name: PROJECT_TITLES.C })
    ).toBeVisible()
    await expect(page.getByRole('list', { name: '외부 링크' })).toHaveCount(0)
  })
})

test.describe('이전/다음 연속 이동', () => {
  test('최근 수정 순(A → B → C)으로 끝까지 갔다가 되돌아온다', async ({
    page,
  }) => {
    const pager = getPager(page)

    // A: 가장 최근이라 이전이 없고, 다음은 B
    await page.goto(getDetailPath(PROJECT_IDS.A))
    const noPrevious = pager.locator('[aria-disabled="true"]')
    await expect(noPrevious).toContainText('이전 프로젝트')
    await expect(noPrevious).toContainText('없음')
    const nextOfA = pager.getByRole('link', {
      name: new RegExp(`다음 프로젝트.*${PROJECT_TITLES.B}`),
    })
    await expect(nextOfA).toHaveAttribute('rel', 'next')

    // A → B
    await nextOfA.click()
    await expect(page).toHaveURL(new RegExp(`${getDetailPath(PROJECT_IDS.B)}$`))
    await expect(
      page.getByRole('heading', { level: 1, name: PROJECT_TITLES.B })
    ).toBeVisible()
    await expect(
      pager.getByRole('link', {
        name: new RegExp(`이전 프로젝트.*${PROJECT_TITLES.A}`),
      })
    ).toHaveAttribute('rel', 'prev')

    // B → C: 가장 오래된 항목이라 다음이 없다
    await pager
      .getByRole('link', {
        name: new RegExp(`다음 프로젝트.*${PROJECT_TITLES.C}`),
      })
      .click()
    await expect(page).toHaveURL(new RegExp(`${getDetailPath(PROJECT_IDS.C)}$`))
    await expect(
      page.getByRole('heading', { level: 1, name: PROJECT_TITLES.C })
    ).toBeVisible()
    const noNext = pager.locator('[aria-disabled="true"]')
    await expect(noNext).toContainText('다음 프로젝트')
    await expect(noNext).toContainText('없음')

    // C → B → A: 이전으로 되돌아온다
    await pager
      .getByRole('link', {
        name: new RegExp(`이전 프로젝트.*${PROJECT_TITLES.B}`),
      })
      .click()
    await expect(page).toHaveURL(new RegExp(`${getDetailPath(PROJECT_IDS.B)}$`))
    await pager
      .getByRole('link', {
        name: new RegExp(`이전 프로젝트.*${PROJECT_TITLES.A}`),
      })
      .click()
    await expect(page).toHaveURL(new RegExp(`${getDetailPath(PROJECT_IDS.A)}$`))
  })

  test('이전/다음에는 비공개·AI 아님 프로젝트가 끼어들지 않는다', async ({
    page,
  }) => {
    // 세 상세 모두에서 이전/다음 링크가 가리키는 주소를 모은다
    const hrefs: string[] = []
    for (const id of [PROJECT_IDS.A, PROJECT_IDS.B, PROJECT_IDS.C]) {
      await page.goto(getDetailPath(id))
      const links = await getPager(page).getByRole('link').all()
      for (const link of links) {
        hrefs.push((await link.getAttribute('href')) ?? '')
      }
    }

    expect(hrefs.length).toBeGreaterThan(0)
    expect(hrefs).not.toContain(getDetailPath(PROJECT_IDS.PRIVATE_AI))
    expect(hrefs).not.toContain(getDetailPath(PROJECT_IDS.NOT_AI))
  })
})

test.describe('새 탭 링크 전체 점검', () => {
  // 홈의 소유자 링크, 상세의 외부 링크, 노션 본문 속 링크까지 새 탭으로 여는 링크는 모두 같은 규칙을 따라야 한다
  for (const path of [
    '/',
    getDetailPath(PROJECT_IDS.A),
    getDetailPath(PROJECT_IDS.B),
  ]) {
    test(`${path}: target="_blank" 링크는 모두 rel에 noopener·noreferrer가 있다`, async ({
      page,
    }) => {
      await page.goto(path)

      const rels = await page.locator('a[target="_blank"]').evaluateAll(links =>
        links.map(link => ({
          href: link.getAttribute('href') ?? '',
          rel: link.getAttribute('rel') ?? '',
        }))
      )

      expect(rels.length).toBeGreaterThan(0)
      for (const { href, rel } of rels) {
        expect(rel, href).toMatch(/\bnoopener\b/)
        expect(rel, href).toMatch(/\bnoreferrer\b/)
      }
    })
  }
})
