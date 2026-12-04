/**
 * 공개 0건 시나리오: 노션 DB에 공개 대상이 하나도 없을 때의 빈 상태 화면.
 * (비공개·AI 아님 페이지만 있으므로 노션 필터가 모두 거르는 상황이기도 하다)
 */

import { expect, test } from '@playwright/test'

test.describe('공개 0건 시나리오', () => {
  test('홈: 오류 없이 히어로와 빈 상태 안내가 보인다', async ({ page }) => {
    await page.goto('/')

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(
      page.getByRole('heading', { name: '대표 프로젝트' })
    ).toBeVisible()
    await expect(
      page.getByText('아직 공개된 프로젝트가 없습니다')
    ).toBeVisible()
    // 오류 안내가 아니라 빈 상태다 (Next의 라우트 안내자도 role="alert"라서 역할이 아닌 문구로 확인한다)
    await expect(page.getByText('불러오지 못했습니다')).toHaveCount(0)
  })

  test('목록: 0건 안내가 보이고 필터 초기화 버튼은 없다 (필터를 쓰지 않았으므로)', async ({
    page,
  }) => {
    await page.goto('/projects')

    await expect(page.getByText('전체 프로젝트 0건')).toBeVisible()
    await expect(
      page.getByText('아직 공개된 프로젝트가 없습니다')
    ).toBeVisible()
    await expect(page.getByRole('link', { name: '필터 초기화' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: /샘플 프로젝트/ })).toHaveCount(
      0
    )
  })

  test('비공개·AI 아님 페이지의 제목은 어디에도 나오지 않는다', async ({
    page,
  }) => {
    for (const path of ['/', '/projects']) {
      await page.goto(path)
      await expect(page.getByText('비공개 AI 프로젝트')).toHaveCount(0)
      await expect(page.getByText('AI 아닌 공개 프로젝트')).toHaveCount(0)
    }
  })
})
