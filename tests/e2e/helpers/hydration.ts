/**
 * 수화(hydration) 대기
 *
 * 서버가 그린 HTML은 React가 붙기 전에도 화면에 보이지만, 이 시점의 클릭·입력은 이벤트가 연결되지 않아
 * 무시될 수 있다 (Radix 선택 상자·체크박스·테마 메뉴 등). React는 수화한 요소에 `__reactProps$…` 속성을
 * 달아 두므로, 그 속성이 생길 때까지 기다리면 시간 추정(sleep) 없이 확실하게 맞출 수 있다.
 */

import { expect, type Locator } from '@playwright/test'

/**
 * 요소가 수화될 때까지 기다린다
 * @param locator - 이벤트 핸들러가 붙는 요소 (클릭·입력할 요소 자신)
 */
export async function waitForHydration(locator: Locator): Promise<void> {
  await expect
    .poll(
      () =>
        locator.evaluate(element =>
          Object.keys(element).some(key => key.startsWith('__reactProps$'))
        ),
      { message: '요소가 수화되지 않았습니다', timeout: 15_000 }
    )
    .toBe(true)
}
