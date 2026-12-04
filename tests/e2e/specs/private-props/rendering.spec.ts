/**
 * 비공개 속성이 실린 공개 프로젝트의 화면 (브라우저 렌더링)
 *
 * HTML·RSC 응답 검사(`api/security.spec.ts`)는 서버가 보내는 값을 본다. 이 스펙은 브라우저가 수화를 마친 뒤의
 * DOM과 사용자가 보는 글자에 비공개 값이 없는지, 그리고 필터·검색을 "비공개 값을 찾는 도구"로 쓸 수 없는지 확인한다.
 */

import { expect, test } from '@playwright/test'
import {
  getDetailPath,
  PROJECT_IDS,
  PROJECT_TITLES,
} from '@tests/e2e/helpers/fixtures'
import { waitForHydration } from '@tests/e2e/helpers/hydration'
import { expectNoLeaks } from '@tests/e2e/helpers/security'
import {
  PRIVATE_PROPERTY_NAMES,
  PRIVATE_SENTINEL,
} from '@tests/fixtures/notion'

test.describe('비공개 속성이 실린 공개 프로젝트', () => {
  test('목록에는 공개 4건이 나오고, 주입 프로젝트는 공개 필드만 보인다', async ({
    page,
  }) => {
    await page.goto('/projects')

    await expect(page.locator('p[aria-live="polite"]')).toHaveText(
      '전체 프로젝트 4건'
    )
    const card = page.getByRole('link', {
      name: PROJECT_TITLES.INJECTED,
      exact: true,
    })
    await expect(card).toBeVisible()
    await expect(card).toHaveAttribute(
      'href',
      getDetailPath(PROJECT_IDS.INJECTED)
    )
    // 비공개·AI 아님은 여전히 없다
    await expect(page.getByText(PROJECT_TITLES.PRIVATE_AI)).toHaveCount(0)
    await expect(page.getByText(PROJECT_TITLES.NOT_AI)).toHaveCount(0)
  })

  test('상세: 제목·상태 등 공개 필드만 보이고, 수화 후 DOM과 글자 어디에도 비공개 값이 없다', async ({
    page,
  }) => {
    await page.goto(getDetailPath(PROJECT_IDS.INJECTED))
    await waitForHydration(page.getByRole('button', { name: '테마 전환' }))

    await expect(
      page.getByRole('heading', { level: 1, name: PROJECT_TITLES.INJECTED })
    ).toBeVisible()
    await expect(page.getByText('완료', { exact: true }).first()).toBeVisible()

    // 사용자가 보는 글자
    const visibleText = await page.locator('body').innerText()
    expectNoLeaks(visibleText, '상세(보이는 글자)')
    // 수화를 마친 뒤의 전체 DOM (속성·숨은 요소·스크립트 데이터 포함)
    const dom = await page.evaluate(() => document.documentElement.outerHTML)
    expectNoLeaks(dom, '상세(수화 후 DOM)')
    // 보조기기에 읽히는 접근성 트리에도 없다
    const aria = await page.locator('body').ariaSnapshot()
    expectNoLeaks(aria, '상세(접근성 트리)')
  })

  test('상세의 링크·이미지 어디에도 비공개 문서 주소가 없다', async ({
    page,
  }) => {
    await page.goto(getDetailPath(PROJECT_IDS.INJECTED))

    const urls = await page.evaluate(() => [
      ...Array.from(document.querySelectorAll('a[href]')).map(a =>
        a.getAttribute('href')
      ),
      ...Array.from(document.querySelectorAll('img[src]')).map(img =>
        img.getAttribute('src')
      ),
    ])

    expect(urls.length).toBeGreaterThan(0)
    for (const url of urls) {
      expect(url ?? '').not.toContain('private.example.invalid')
      expect(url ?? '').not.toContain(PRIVATE_SENTINEL)
    }
  })
})

test.describe('검색·필터를 오라클로 쓸 수 없다', () => {
  test('비공개 값의 표식으로 검색하면 0건이다 (검색은 제목·요약만 본다)', async ({
    page,
  }) => {
    await page.goto(`/projects?q=${encodeURIComponent(PRIVATE_SENTINEL)}`)
    await waitForHydration(page.getByRole('searchbox', { name: '키워드' }))

    await expect(page.locator('p[aria-live="polite"]')).toHaveText(
      '조건에 맞는 프로젝트 0건'
    )
    await expect(
      page.getByRole('link', { name: PROJECT_TITLES.INJECTED, exact: true })
    ).toHaveCount(0)
  })

  test('비공개 속성명으로 검색해도 0건이다', async ({ page }) => {
    for (const name of PRIVATE_PROPERTY_NAMES) {
      await page.goto(`/projects?q=${encodeURIComponent(name)}`)

      await expect(page.locator('p[aria-live="polite"]'), name).toHaveText(
        '조건에 맞는 프로젝트 0건'
      )
    }
  })
})
