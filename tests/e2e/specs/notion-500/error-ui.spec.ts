/**
 * 노션 500 시나리오: 모든 노션 호출이 실패한 채로 빌드·기동한 앱의 오류 화면.
 * - 빌드는 실패하지 않는다 (`generateStaticParams`·홈 대표 섹션이 오류를 스스로 처리)
 * - 홈은 히어로를 유지하고 대표 섹션만 안내 문구로 대체한다
 * - 목록은 에러 바운더리 화면을 보여 주고, 내부 정보(스택·스텁 메시지)는 노출하지 않는다
 */

import { expect, test } from '@playwright/test'
import { getDetailPath, PROJECT_IDS } from '@tests/e2e/helpers/fixtures'
import { resolveE2EConfig } from '@tests/e2e/support/e2e-config'

const { stubUrl } = resolveE2EConfig()

test.describe('노션 500 시나리오', () => {
  test('홈: 히어로는 그대로 보이고 대표 프로젝트 섹션만 안내 문구로 대체된다', async ({
    page,
  }) => {
    await page.goto('/')

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(
      page
        .getByRole('alert')
        .filter({ hasText: '대표 프로젝트를 불러오지 못했습니다' })
    ).toBeVisible()
    await expect(
      page.getByRole('link', { name: '프로젝트 목록 보기' })
    ).toBeVisible()
  })

  test('목록: 에러 화면과 다시 시도 버튼이 보이고 내부 정보는 노출되지 않는다', async ({
    page,
  }) => {
    await page.goto('/projects')

    const alert = page
      .getByRole('alert')
      .filter({ hasText: '문제가 발생했습니다' })
    await expect(alert).toBeVisible()
    await expect(alert).toContainText('프로젝트 목록을 불러오지 못했습니다')
    await expect(page.getByRole('button', { name: '다시 시도' })).toBeVisible()
    await expect(page.getByRole('link', { name: '홈으로' })).toBeVisible()

    // 원인(스텁 메시지·노션 오류 코드)은 화면에 나오지 않는다
    const html = await page.content()
    expect(html).not.toContain('의도된 서버 오류')
    expect(html).not.toContain('internal_server_error')
  })

  // 알려진 갭 (tasks/028 "발견 사항 1"): 상세는 `notFound()`가 HTTP 404가 되도록 `loading.tsx`를 두지 않아,
  // 노션 오류가 스트리밍 시작 전에 발생하면 사이트의 에러 화면 대신 Next의 기본 500 화면이 나온다.
  // 사이트 에러 화면이 나오도록 고치면 `fixme`를 `test`로 바꾼다. 지금 지켜야 할 것(HTTP 500, 내부 정보 미노출)은
  // `api/degraded.spec.ts`가 단언한다.
  test.fixme(
    '상세: 노션 장애 시에도 사이트의 에러 화면과 목록으로 돌아가는 링크가 나온다',
    async ({ page }) => {
      await page.goto(getDetailPath(PROJECT_IDS.A))

      const alert = page
        .getByRole('alert')
        .filter({ hasText: '문제가 발생했습니다' })
      await expect(alert).toBeVisible()
      await expect(alert).toContainText('프로젝트를 불러오지 못했습니다')
      await expect(
        page.getByRole('button', { name: '다시 시도' })
      ).toBeVisible()
      await expect(
        page.getByRole('link', { name: '프로젝트 목록' })
      ).toBeVisible()
    }
  )

  test('다시 시도: 노션이 계속 실패하면 에러 화면에 머물고, 버튼은 다시 누를 수 있다', async ({
    page,
  }) => {
    await page.goto('/projects')
    const retry = page.getByRole('button', { name: '다시 시도' })
    await expect(retry).toBeVisible()

    await retry.click()

    // 스텁이 여전히 500이므로 같은 에러 화면이 다시 나온다 (빈 화면·무한 로딩이 아니다)
    await expect(
      page.getByRole('alert').filter({ hasText: '문제가 발생했습니다' })
    ).toBeVisible()
    await expect(retry).toBeEnabled()
    await expect(retry).toHaveText(/다시 시도/)
  })

  test('스텁이 실제로 500을 응답했다', async ({ request }) => {
    const { scenario, requests } = (await (
      await request.get(`${stubUrl}/__requests`)
    ).json()) as { scenario: string; requests: { status: number }[] }

    expect(scenario).toBe('notion-500')
    expect(requests.length).toBeGreaterThan(0)
    expect(requests.every(item => item.status === 500)).toBe(true)
  })
})
