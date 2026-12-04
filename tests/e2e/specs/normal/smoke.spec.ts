/**
 * 정상 시나리오 스모크: 스텁 데이터로 빌드·기동한 앱에서 홈 → 목록 → 상세가 픽스처 값으로 렌더링된다.
 * 기대값은 `tests/fixtures/notion` 픽스처의 변환 결과다 (A: 대표·완료, B: 운영중, C: 진행중).
 */

import { expect, test } from '@playwright/test'
import { resolveE2EConfig } from '@tests/e2e/support/e2e-config'

const { stubUrl } = resolveE2EConfig()

const PROJECT_A_ID = 'aaaaaaaa-0000-4000-8000-000000000001'
const PROJECT_B_ID = 'aaaaaaaa-0000-4000-8000-000000000002'

test.describe('정상 시나리오 스모크', () => {
  test('홈: 히어로와 대표 프로젝트(A만)가 보인다', async ({ page }) => {
    await page.goto('/')

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(
      page.getByRole('heading', { name: '대표 프로젝트' })
    ).toBeVisible()

    // 대표가 하나라도 있으면 대표만 노출한다 (픽스처에서 대표는 A뿐)
    const cardA = page.getByRole('link', { name: /샘플 프로젝트 A/ })
    await expect(cardA).toBeVisible()
    await expect(cardA).toHaveAttribute('href', `/projects/${PROJECT_A_ID}`)
    await expect(
      page.getByRole('link', { name: /샘플 프로젝트 B/ })
    ).toHaveCount(0)
  })

  test('목록: 공개 3건만 최근 수정 순으로 보이고, 비공개·AI 아님은 보이지 않는다', async ({
    page,
  }) => {
    await page.goto('/projects')

    await expect(page.getByText('전체 프로젝트 3건')).toBeVisible()

    const titles = await page
      .getByRole('link', { name: /샘플 프로젝트 [ABC]/ })
      .evaluateAll(links =>
        links.map(link => link.getAttribute('href')?.split('/').pop())
      )
    expect(titles).toEqual([
      PROJECT_A_ID,
      PROJECT_B_ID,
      'aaaaaaaa-0000-4000-8000-000000000003',
    ])

    // 스텁 DB에는 있지만 노션 필터(AI + 공개)가 걸러야 하는 페이지
    await expect(page.getByText('비공개 AI 프로젝트')).toHaveCount(0)
    await expect(page.getByText('AI 아닌 공개 프로젝트')).toHaveCount(0)
  })

  test('목록 → 상세: 카드를 눌러 상세로 이동하고 픽스처 내용이 렌더링된다', async ({
    page,
  }) => {
    await page.goto('/projects')
    await page.getByRole('link', { name: /샘플 프로젝트 A/ }).click()

    await expect(page).toHaveURL(new RegExp(`/projects/${PROJECT_A_ID}$`))
    await expect(
      page.getByRole('heading', { level: 1, name: '샘플 프로젝트 A' })
    ).toBeVisible()

    // 핵심 성과·외부 링크 (픽스처 값)
    await expect(page.getByText('처리 시간 50% 단축')).toBeVisible()
    await expect(
      page.locator('a[href="https://github.com/example/sample-a"]')
    ).toBeVisible()

    // 본문 블록: 제목·코드
    await expect(page.getByRole('heading', { name: '개요' })).toBeVisible()
    await expect(page.getByText('const answer = 42')).toBeVisible()
  })

  test('상세: 본문의 위험한 링크는 링크로 렌더링되지 않는다', async ({
    page,
  }) => {
    await page.goto(`/projects/${PROJECT_A_ID}`)
    await expect(page.getByRole('heading', { name: '개요' })).toBeVisible()

    // 픽스처 본문에는 `javascript:` 링크와 이미지가 들어 있다
    await expect(page.locator('a[href^="javascript:" i]')).toHaveCount(0)
    await expect(page.locator('img[src^="javascript:" i]')).toHaveCount(0)
    // 위험한 링크의 글자는 평문으로 남는다
    await expect(page.getByText('위험링크')).toBeVisible()
  })

  test('앱이 실제로 노션 대신 스텁을 호출했다 (baseUrl 주입 확인)', async ({
    request,
  }) => {
    const response = await request.get(`${stubUrl}/__requests`)
    const { scenario, requests } = (await response.json()) as {
      scenario: string
      requests: { method: string; path: string; status: number }[]
    }

    expect(scenario).toBe('normal')
    const calls = requests.map(item => `${item.method} ${item.path}`)
    expect(calls).toContain(
      'GET /v1/databases/eeeeeeeeeeeeeeeeeeeeeeeeeeee0001'
    )
    expect(calls.some(call => call.includes('/data_sources/'))).toBe(true)
    expect(calls.some(call => call.includes('/blocks/'))).toBe(true)
    // 모든 호출이 성공했다
    expect(requests.every(item => item.status === 200)).toBe(true)
  })
})
