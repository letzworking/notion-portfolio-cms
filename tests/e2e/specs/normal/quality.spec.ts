/**
 * 품질 회귀: 다크모드 유지, 가로 스크롤 없음, 콘솔 오류 0건, 키보드 조작, 제목·이미지 대체 텍스트
 * 375px와 1280px 두 프로젝트에서 모두 실행된다.
 */

import { expect, test, type Page } from '@playwright/test'
import { collectConsoleErrors } from '@tests/e2e/helpers/console'
import {
  getDetailPath,
  PROJECT_IDS,
  UNKNOWN_ID,
} from '@tests/e2e/helpers/fixtures'
import { waitForHydration } from '@tests/e2e/helpers/hydration'

/** 방문자가 보는 주요 화면 (404 포함) */
const PAGES: readonly {
  name: string
  path: string
  isErrorDocument?: boolean
}[] = [
  { name: '홈', path: '/' },
  { name: '목록', path: '/projects' },
  { name: '상세 A (본문·외부 링크 있음)', path: getDetailPath(PROJECT_IDS.A) },
  { name: '상세 B (노션 file 이미지)', path: getDetailPath(PROJECT_IDS.B) },
  { name: '상세 C (이미지·링크 없음)', path: getDetailPath(PROJECT_IDS.C) },
  { name: '상세 404', path: getDetailPath(UNKNOWN_ID), isErrorDocument: true },
  {
    name: '전역 404',
    path: '/this-page-does-not-exist',
    isErrorDocument: true,
  },
]

/** 문서 가로 방향으로 넘치는 길이 (0 이하면 가로 스크롤이 없다) */
async function getHorizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth
  )
}

test.describe('다크모드', () => {
  test('다크로 바꾸면 새로고침해도 유지되고, 라이트로 되돌리면 그것도 유지된다', async ({
    page,
  }) => {
    await page.goto('/')
    const toggle = page.getByRole('button', { name: '테마 전환' })
    await waitForHydration(toggle)
    const html = page.locator('html')
    await expect(html).not.toHaveClass(/dark/)

    await toggle.click()
    await page.getByRole('menuitemradio', { name: '다크' }).click()
    await expect(html).toHaveClass(/dark/)
    expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe(
      'dark'
    )

    // 새로고침 직후에도 다크 (저장된 값을 읽어 첫 화면부터 적용)
    await page.reload()
    await expect(html).toHaveClass(/dark/)
    // 다른 화면으로 이동해도 유지
    await page.goto('/projects')
    await expect(html).toHaveClass(/dark/)

    const toggleAgain = page.getByRole('button', { name: '테마 전환' })
    await waitForHydration(toggleAgain)
    await toggleAgain.click()
    await page.getByRole('menuitemradio', { name: '라이트' }).click()
    await expect(html).not.toHaveClass(/dark/)
    await page.reload()
    await expect(html).not.toHaveClass(/dark/)
  })

  test('선택한 테마가 메뉴에 표시된다 (스크린리더용 aria-checked)', async ({
    page,
  }) => {
    await page.goto('/')
    const toggle = page.getByRole('button', { name: '테마 전환' })
    await waitForHydration(toggle)

    await toggle.click()
    await page.getByRole('menuitemradio', { name: '다크' }).click()
    await toggle.click()

    await expect(
      page.getByRole('menuitemradio', { name: '다크' })
    ).toHaveAttribute('aria-checked', 'true')
    await expect(
      page.getByRole('menuitemradio', { name: '라이트' })
    ).toHaveAttribute('aria-checked', 'false')
  })
})

test.describe('레이아웃과 콘솔', () => {
  for (const { name, path, isErrorDocument } of PAGES) {
    test(`${name}: 가로 스크롤이 없다`, async ({ page }) => {
      await page.goto(path)
      await waitForHydration(page.getByRole('button', { name: '테마 전환' }))

      expect(await getHorizontalOverflow(page)).toBeLessThanOrEqual(0)
    })

    test(`${name}: 콘솔 오류와 처리되지 않은 예외가 없다`, async ({ page }) => {
      const errors = collectConsoleErrors(page, {
        allowDocumentLoadFailure: isErrorDocument,
      })

      await page.goto(path)
      // 수화 오류(불일치 등)는 수화가 끝나는 시점에 나오므로 그 뒤에 확인한다
      await waitForHydration(page.getByRole('button', { name: '테마 전환' }))

      expect(errors).toEqual([])
    })
  }

  test('상세 A: 코드·표가 있는 본문도 375px에서 가로로 넘치지 않는다', async ({
    page,
  }) => {
    await page.goto(getDetailPath(PROJECT_IDS.A))
    await expect(page.getByText('const answer = 42')).toBeVisible()

    expect(await getHorizontalOverflow(page)).toBeLessThanOrEqual(0)
  })
})

// v1 Task 015 "뷰포트 × 테마" 조합 중 다크 (라이트는 위 '레이아웃과 콘솔'이 기본 테마로 확인한다)
test.describe('다크모드 레이아웃', () => {
  for (const { name, path } of PAGES) {
    test(`${name}: 다크에서도 가로 스크롤이 없다`, async ({ page }) => {
      // 저장된 테마를 미리 넣어 첫 화면부터 다크로 연다
      await page.addInitScript(() => localStorage.setItem('theme', 'dark'))
      await page.goto(path)
      await waitForHydration(page.getByRole('button', { name: '테마 전환' }))
      await expect(page.locator('html')).toHaveClass(/dark/)

      expect(await getHorizontalOverflow(page)).toBeLessThanOrEqual(0)
    })
  }
})

test.describe('문서 구조', () => {
  for (const { name, path } of PAGES) {
    test(`${name}: h1이 하나이고, 모든 이미지에 대체 텍스트 속성이 있다`, async ({
      page,
    }) => {
      await page.goto(path)

      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      await expect(page.locator('img:not([alt])')).toHaveCount(0)
      await expect(page.locator('html')).toHaveAttribute('lang', 'ko')
    })
  }
})

test.describe('키보드 조작', () => {
  test('첫 Tab이 본문 바로가기에 닿고, Enter로 본문으로 이동한다', async ({
    page,
  }) => {
    await page.goto('/projects')
    await waitForHydration(page.getByRole('button', { name: '테마 전환' }))

    await page.keyboard.press('Tab')
    const skipLink = page.getByRole('link', { name: '본문 바로가기' })
    await expect(skipLink).toBeFocused()
    // 포커스를 받으면 화면에 보인다
    await expect(skipLink).toBeVisible()

    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/#main-content$/)
    await expect(page.locator('#main-content')).toBeFocused()
  })

  test('Tab 순서: 본문 바로가기 → 사이트명 → 홈 → 프로젝트 → 테마 전환', async ({
    page,
  }) => {
    await page.goto('/')
    await waitForHydration(page.getByRole('button', { name: '테마 전환' }))

    const expectedOrder = [
      '본문 바로가기',
      'AI 프로젝트 포트폴리오',
      '홈',
      '프로젝트',
      '테마 전환',
    ]
    for (const name of expectedOrder) {
      await page.keyboard.press('Tab')
      await expect(
        page.getByRole(name === '테마 전환' ? 'button' : 'link', {
          name,
          exact: true,
        })
      ).toBeFocused()
    }
  })

  test('키보드만으로 필터를 걸고 칩을 해제할 수 있다', async ({ page }) => {
    await page.goto('/projects')
    await waitForHydration(page.getByRole('searchbox', { name: '키워드' }))

    // 체크박스에 포커스를 두고 Space로 선택
    const python = page.getByRole('checkbox', { name: 'Python', exact: true })
    await python.focus()
    await page.keyboard.press('Space')
    await expect(python).toBeChecked()
    await expect
      .poll(() => new URL(page.url()).searchParams.getAll('lang'))
      .toEqual(['Python'])

    // 칩의 해제 버튼에 포커스를 두고 Enter로 해제
    const removeChip = page.getByRole('button', {
      name: '언어 Python 필터 해제',
    })
    await removeChip.focus()
    await page.keyboard.press('Enter')

    await expect(page).toHaveURL(/\/projects$/)
    await expect(python).not.toBeChecked()
    // 해제 후 포커스는 키워드 입력창으로 이동한다
    await expect(page.getByRole('searchbox', { name: '키워드' })).toBeFocused()
  })

  test('키보드로 키워드를 입력하고 Enter로 검색한다', async ({ page }) => {
    await page.goto('/projects')
    const keyword = page.getByRole('searchbox', { name: '키워드' })
    await waitForHydration(keyword)

    await keyword.focus()
    await page.keyboard.type('데모')
    await page.keyboard.press('Enter')

    await expect
      .poll(() => new URL(page.url()).searchParams.get('q'))
      .toBe('데모')
    await expect(page.locator('p[aria-live="polite"]')).toHaveText(
      '조건에 맞는 프로젝트 1건'
    )
  })
})
