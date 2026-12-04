/**
 * 목록 필터 (진행 상태·개발언어·키워드·칩 해제·초기화·URL 복원)
 *
 * 픽스처 기준 기대값
 * - 상태: A 완료, B 운영중, C 진행중
 * - 개발언어: A TypeScript·Python, B Python, C 없음 (선택지는 빈도순: Python, TypeScript)
 * - 요약: A "…GitHub 링크…", B "…데모 링크…비어 있음", C "…모두 비어 있는…"
 * 필터는 클라이언트 컴포넌트라 수화가 끝난 뒤에 조작해야 이벤트가 연결된다 (`waitForHydration`).
 */

import { expect, test, type Locator, type Page } from '@playwright/test'
import { waitForHydration } from '@tests/e2e/helpers/hydration'
import { PROJECT_IDS, PROJECT_TITLES } from '@tests/e2e/helpers/fixtures'

/** 목록 페이지를 열고 필터 바가 수화될 때까지 기다린다 */
async function openProjects(page: Page, query = ''): Promise<void> {
  await page.goto(`/projects${query}`)
  await waitForHydration(getKeywordInput(page))
}

/** 건수 안내 문구 ("전체 프로젝트 N건" 또는 "조건에 맞는 프로젝트 N건") */
function getCount(page: Page): Locator {
  return page.locator('p[aria-live="polite"]')
}

/** 프로젝트 카드 링크 */
function getCard(page: Page, title: string): Locator {
  return page.getByRole('link', { name: title, exact: true })
}

/** 현재 URL의 쿼리 */
function getQuery(page: Page): URLSearchParams {
  return new URL(page.url()).searchParams
}

/**
 * 진행 상태 선택 상자에서 값을 고르고 URL에 반영될 때까지 기다린다.
 * 반영을 기다리지 않고 다음 조건을 바꾸면, 아직 URL에 없는 이전 선택이 사라진 상태를 기준으로 다음 조건이
 * 적용된다 (필터는 URL이 기준이라, 사람도 화면에 반영된 뒤에 다음 조작을 하는 것과 같은 순서를 따른다).
 */
async function selectStatus(page: Page, status: string): Promise<void> {
  await page.getByRole('combobox', { name: '진행 상태' }).click()
  await page.getByRole('option', { name: status, exact: true }).click()
  await expect.poll(() => getQuery(page).get('status')).toBe(status)
}

/** 키워드를 입력하고 Enter로 즉시 반영한 뒤 URL에 반영될 때까지 기다린다 */
async function searchKeyword(page: Page, keyword: string): Promise<void> {
  const input = getKeywordInput(page)
  await input.fill(keyword)
  await input.press('Enter')
  await expect.poll(() => getQuery(page).get('q')).toBe(keyword)
}

/** 키워드 입력창 (칩 해제 버튼의 이름에도 "키워드"가 들어 있어 라벨이 아닌 검색 상자 역할로 찾는다) */
function getKeywordInput(page: Page): Locator {
  return page.getByRole('searchbox', { name: '키워드' })
}

/** 개발언어 체크박스 */
function getLanguage(page: Page, language: string): Locator {
  return page.getByRole('checkbox', { name: language, exact: true })
}

/**
 * 개발언어 체크박스를 켜거나 끈다.
 * 이 체크박스는 URL이 바뀐 뒤에야 상태가 반영되는 제어 컴포넌트라, 누른 직후 상태가 바뀌어 있어야 하는
 * `check()`·`uncheck()`는 쓰지 않고 누른 뒤 원하는 상태가 될 때까지 기다린다.
 */
async function setLanguage(
  page: Page,
  language: string,
  checked: boolean
): Promise<void> {
  const checkbox = getLanguage(page, language)
  await checkbox.click()
  await expect(checkbox).toBeChecked({ checked })
  await expect
    .poll(() => getQuery(page).getAll('lang').includes(language))
    .toBe(checked)
}

/** 적용 중인 필터 칩 목록 */
function getChips(page: Page): Locator {
  return page.getByRole('list', { name: '적용 중인 필터' })
}

test.describe('필터 단독', () => {
  test('진행 상태: 완료를 고르면 A만 남고 URL과 칩에 반영된다', async ({
    page,
  }) => {
    await openProjects(page)
    await expect(getCount(page)).toHaveText('전체 프로젝트 3건')

    await selectStatus(page, '완료')

    await expect.poll(() => getQuery(page).get('status')).toBe('완료')
    await expect(getCount(page)).toHaveText('조건에 맞는 프로젝트 1건')
    await expect(getCard(page, PROJECT_TITLES.A)).toBeVisible()
    await expect(getCard(page, PROJECT_TITLES.B)).toHaveCount(0)
    await expect(getCard(page, PROJECT_TITLES.C)).toHaveCount(0)
    await expect(getChips(page)).toContainText('상태: 완료')
  })

  test('개발언어: Python은 A·B, TypeScript는 A만, 둘을 함께 고르면 합집합(A·B)이다', async ({
    page,
  }) => {
    await openProjects(page)

    await setLanguage(page, 'Python', true)
    await expect(getCount(page)).toHaveText('조건에 맞는 프로젝트 2건')
    await expect(getCard(page, PROJECT_TITLES.C)).toHaveCount(0)

    await setLanguage(page, 'Python', false)
    await setLanguage(page, 'TypeScript', true)
    await expect(getCount(page)).toHaveText('조건에 맞는 프로젝트 1건')
    await expect(getCard(page, PROJECT_TITLES.A)).toBeVisible()

    // 언어끼리는 OR: AND였다면 두 언어를 모두 쓰는 A만 남는다
    await setLanguage(page, 'Python', true)
    await expect(getCount(page)).toHaveText('조건에 맞는 프로젝트 2건')
    await expect(getCard(page, PROJECT_TITLES.A)).toBeVisible()
    await expect(getCard(page, PROJECT_TITLES.B)).toBeVisible()
    await expect
      .poll(() => getQuery(page).getAll('lang').length)
      .toBeGreaterThan(0)
  })

  test('키워드: Enter로 즉시 반영하고, 제목·요약을 대소문자 구분 없이 찾는다', async ({
    page,
  }) => {
    await openProjects(page)
    const keyword = getKeywordInput(page)

    await keyword.fill('데모')
    await keyword.press('Enter')
    await expect.poll(() => getQuery(page).get('q')).toBe('데모')
    await expect(getCount(page)).toHaveText('조건에 맞는 프로젝트 1건')
    await expect(getCard(page, PROJECT_TITLES.B)).toBeVisible()

    // 대소문자 구분 없음: 요약의 "GitHub"를 소문자로 찾는다
    await keyword.fill('github')
    await keyword.press('Enter')
    await expect(getCount(page)).toHaveText('조건에 맞는 프로젝트 1건')
    await expect(getCard(page, PROJECT_TITLES.A)).toBeVisible()

    // 여러 건 일치: "비어 있"은 B와 C의 요약에 모두 있다
    await keyword.fill('비어 있')
    await keyword.press('Enter')
    await expect(getCount(page)).toHaveText('조건에 맞는 프로젝트 2건')
    await expect(getCard(page, PROJECT_TITLES.A)).toHaveCount(0)
  })

  test('키워드: Enter 없이 입력만 해도 잠시 뒤 URL에 반영된다 (디바운스)', async ({
    page,
  }) => {
    await openProjects(page)

    await getKeywordInput(page).fill('데모')

    await expect.poll(() => getQuery(page).get('q')).toBe('데모')
    await expect(getCount(page)).toHaveText('조건에 맞는 프로젝트 1건')
  })

  // v1 Task 019 회귀: 입력 중간 상태(글자마다)가 히스토리에 쌓이면 뒤로가기가 입력 중간 화면으로 간다
  test('키워드: 디바운스 입력은 히스토리 항목을 늘리지 않는다 (replace)', async ({
    page,
  }) => {
    await openProjects(page)
    const lengthBefore = await page.evaluate(() => history.length)

    // 글자를 하나씩 천천히 쳐서 입력 도중에 여러 번 반영될 수 있게 한다
    await getKeywordInput(page).pressSequentially('데모', { delay: 400 })

    await expect.poll(() => getQuery(page).get('q')).toBe('데모')
    expect(await page.evaluate(() => history.length)).toBe(lengthBefore)
  })
})

test.describe('필터 조합과 빈 결과', () => {
  test('상태·언어·키워드는 모두 만족해야 한다 (AND)', async ({ page }) => {
    await openProjects(page)

    await selectStatus(page, '운영중')
    await setLanguage(page, 'Python', true)
    await expect(getCount(page)).toHaveText('조건에 맞는 프로젝트 1건')
    await expect(getCard(page, PROJECT_TITLES.B)).toBeVisible()

    // 키워드까지 더하면 B의 요약에 없는 단어라 0건
    await searchKeyword(page, 'GitHub')
    await expect(getCount(page)).toHaveText('조건에 맞는 프로젝트 0건')
  })

  test('조건에 맞는 프로젝트가 없으면 안내와 초기화 링크가 나온다', async ({
    page,
  }) => {
    await openProjects(page)

    // Python을 쓰는 프로젝트(A·B) 중 진행중인 것은 없다
    await selectStatus(page, '진행중')
    await setLanguage(page, 'Python', true)

    await expect(getCount(page)).toHaveText('조건에 맞는 프로젝트 0건')
    await expect(
      page.getByText('조건에 맞는 프로젝트가 없습니다')
    ).toBeVisible()
    await page.getByRole('link', { name: '필터 초기화' }).click()
    await expect(page).toHaveURL(/\/projects$/)
    await expect(getCount(page)).toHaveText('전체 프로젝트 3건')
  })
})

test.describe('칩 해제와 초기화', () => {
  test('칩을 하나씩 해제하면 그 조건만 풀리고, 해제 후 포커스는 키워드 입력창으로 간다', async ({
    page,
  }) => {
    await openProjects(page, '?status=완료&lang=Python')
    await expect(getCount(page)).toHaveText('조건에 맞는 프로젝트 1건')

    await page.getByRole('button', { name: '상태 완료 필터 해제' }).click()
    await expect.poll(() => getQuery(page).get('status')).toBeNull()
    expect(getQuery(page).getAll('lang')).toEqual(['Python'])
    await expect(getCount(page)).toHaveText('조건에 맞는 프로젝트 2건')
    // 해제 버튼이 사라지므로 키보드 흐름이 끊기지 않게 포커스를 옮긴다
    await expect(getKeywordInput(page)).toBeFocused()

    await page.getByRole('button', { name: '언어 Python 필터 해제' }).click()
    await expect(page).toHaveURL(/\/projects$/)
    await expect(getCount(page)).toHaveText('전체 프로젝트 3건')
    await expect(getChips(page)).toHaveCount(0)
  })

  test('필터 초기화: 조건이 없으면 비활성, 있으면 모두 지우고 입력창도 비운다', async ({
    page,
  }) => {
    await openProjects(page)
    const reset = page.getByRole('button', { name: '필터 초기화' })
    await expect(reset).toBeDisabled()

    await selectStatus(page, '완료')
    await setLanguage(page, 'Python', true)
    await searchKeyword(page, '샘플')
    const keyword = getKeywordInput(page)
    await expect(reset).toBeEnabled()
    await expect(getChips(page).getByRole('listitem')).toHaveCount(3)

    await reset.click()

    await expect(page).toHaveURL(/\/projects$/)
    await expect(getCount(page)).toHaveText('전체 프로젝트 3건')
    await expect(keyword).toHaveValue('')
    await expect(getLanguage(page, 'Python')).not.toBeChecked()
    await expect(reset).toBeDisabled()
  })
})

test.describe('URL 복원과 히스토리', () => {
  test('URL의 조건이 화면에 그대로 복원되고 새로고침해도 유지된다', async ({
    page,
  }) => {
    await openProjects(page, '?status=완료&lang=Python&q=샘플')

    const verify = async () => {
      await expect(getCount(page)).toHaveText('조건에 맞는 프로젝트 1건')
      await expect(
        page.getByRole('combobox', { name: '진행 상태' })
      ).toHaveText('완료')
      await expect(getLanguage(page, 'Python')).toBeChecked()
      await expect(getKeywordInput(page)).toHaveValue('샘플')
      await expect(getChips(page)).toContainText('상태: 완료')
      await expect(getChips(page)).toContainText('언어: Python')
      await expect(getChips(page)).toContainText('키워드: 샘플')
    }

    await verify()
    await page.reload()
    await waitForHydration(getKeywordInput(page))
    await verify()
  })

  test('뒤로가기: 조건을 바꾼 순서대로 직전 필터가 복원된다', async ({
    page,
  }) => {
    await openProjects(page)

    // 건수가 단계마다 달라지게 한다: 전체 3건 → Python 2건 → Python+완료 1건
    await setLanguage(page, 'Python', true)
    await expect(getCount(page)).toHaveText('조건에 맞는 프로젝트 2건')
    await selectStatus(page, '완료')
    await expect(getCount(page)).toHaveText('조건에 맞는 프로젝트 1건')

    // 화면이 직전 필터로 바뀐 것을 확인한 뒤에 다음 뒤로가기를 누른다 (사람이 보는 순서와 같다)
    await page.goBack()
    await expect(getCount(page)).toHaveText('조건에 맞는 프로젝트 2건')
    expect(getQuery(page).get('status')).toBeNull()
    expect(getQuery(page).getAll('lang')).toEqual(['Python'])
    await expect(getLanguage(page, 'Python')).toBeChecked()

    await page.goBack()
    await expect(page).toHaveURL(/\/projects$/)
    await expect(getCount(page)).toHaveText('전체 프로젝트 3건')
    await expect(getLanguage(page, 'Python')).not.toBeChecked()
  })

  test('상세에 들어갔다 뒤로 오면 필터 조건이 유지된다', async ({ page }) => {
    await openProjects(page, '?status=완료')
    await getCard(page, PROJECT_TITLES.A).click()
    await expect(page).toHaveURL(new RegExp(`/projects/${PROJECT_IDS.A}$`))

    await page.goBack()

    expect(getQuery(page).get('status')).toBe('완료')
    await expect(getCount(page)).toHaveText('조건에 맞는 프로젝트 1건')
  })
})

test.describe('잘못된 쿼리 파라미터', () => {
  test('허용되지 않은 상태·언어는 무시되고 전체 목록이 나온다 (오류 화면 없음)', async ({
    page,
  }) => {
    const dialogs: string[] = []
    page.on('dialog', dialog => {
      dialogs.push(dialog.message())
      void dialog.dismiss()
    })

    await openProjects(
      page,
      `?status=${encodeURIComponent('악성값')}&lang=Rust&lang=${encodeURIComponent('<script>alert(1)</script>')}`
    )

    await expect(getCount(page)).toHaveText('전체 프로젝트 3건')
    await expect(getChips(page)).toHaveCount(0)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('프로젝트')
    expect(dialogs).toEqual([])
  })

  test('프로토타입 오염을 노린 값과 중복 파라미터도 안전하게 무시한다', async ({
    page,
  }) => {
    await openProjects(
      page,
      '?status=__proto__&status=constructor&lang=__proto__'
    )

    await expect(getCount(page)).toHaveText('전체 프로젝트 3건')
    await expect(getChips(page)).toHaveCount(0)
  })

  test('키워드는 50자까지만 쓰인다', async ({ page }) => {
    const longKeyword = '가'.repeat(60)

    await openProjects(page, `?q=${encodeURIComponent(longKeyword)}`)

    await expect(getChips(page)).toContainText(`키워드: ${'가'.repeat(50)}`)
    await expect(getChips(page)).not.toContainText('가'.repeat(51))
    await expect(getCount(page)).toHaveText('조건에 맞는 프로젝트 0건')
  })
})
