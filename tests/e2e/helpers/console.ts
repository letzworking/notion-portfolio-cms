/**
 * 콘솔 오류 수집 (품질 회귀: 콘솔 오류 0건)
 */

import type { ConsoleMessage, Page } from '@playwright/test'

/**
 * 알려진 예외: Next 이미지 최적화(`/_next/image`)가 픽스처의 가짜 노션 file 이미지 주소를 받아 오지 못해
 * 브라우저가 남기는 "Failed to load resource" 오류. 화면은 대체 UI로 처리되고, 이 요청은 실제 호스트로 나가는
 * 가짜 주소 때문에 생긴다 (tasks/027 "알려진 한계"). 그 밖의 콘솔 오류는 모두 걸러내지 않는다.
 */
function isFixtureImageFailure(message: ConsoleMessage): boolean {
  return (
    message.text().includes('Failed to load resource') &&
    message.location().url.includes('/_next/image')
  )
}

/** 이동한 문서 자체의 로딩 실패 로그인지 (오류가 난 주소가 현재 문서의 주소와 같다) */
function isDocumentLoadFailure(page: Page, message: ConsoleMessage): boolean {
  return (
    message.text().includes('Failed to load resource') &&
    message.location().url === page.url()
  )
}

/** 콘솔 오류 수집 옵션 */
export interface CollectConsoleErrorsOptions {
  /**
   * 이동한 문서 자체가 404 같은 오류 응답인 화면을 검사할 때 켠다.
   * Chrome은 문서 응답이 404면 "Failed to load resource: … 404" 오류를 콘솔에 남기는데, 404 화면에서는
   * 의도된 동작이다. 하위 리소스(스크립트·이미지·API)의 실패는 이 옵션을 켜도 그대로 오류로 센다.
   */
  allowDocumentLoadFailure?: boolean
}

/**
 * 페이지의 콘솔 오류와 처리되지 않은 예외를 모은다. 이동하기 전에 호출하고 끝난 뒤 배열을 단언한다.
 * @param page - 검사할 페이지
 * @param options - 수집 옵션
 * @returns 오류 설명이 쌓이는 배열 (비어 있어야 정상)
 */
export function collectConsoleErrors(
  page: Page,
  options: CollectConsoleErrorsOptions = {}
): string[] {
  const errors: string[] = []
  page.on('console', message => {
    if (message.type() !== 'error') return
    if (isFixtureImageFailure(message)) return
    if (
      options.allowDocumentLoadFailure &&
      isDocumentLoadFailure(page, message)
    ) {
      return
    }
    errors.push(`console.error: ${message.text()}`)
  })
  page.on('pageerror', error => {
    errors.push(`pageerror: ${error.message}`)
  })
  return errors
}
