/**
 * 링크 주소 안전성 검사 테스트
 * 노션에서 온 주소가 위험한 프로토콜이면 링크로 렌더링하지 않는다.
 */

import { describe, expect, it } from 'vitest'
import { isSafeHref } from '@/lib/utils/safe-url'

describe('isSafeHref', () => {
  it('http·https·mailto 절대 주소는 허용', () => {
    for (const href of [
      'https://example.com/path?q=1#hash',
      'http://example.com',
      'mailto:hello@example.com',
    ]) {
      expect(isSafeHref(href), href).toBe(true)
    }
  })

  it('javascript:·data:·vbscript:·file:·ftp: 는 거절', () => {
    for (const href of [
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      'file:///etc/passwd',
      'ftp://example.com/file',
    ]) {
      expect(isSafeHref(href), href).toBe(false)
    }
  })

  it('대소문자·앞 공백·탭/줄바꿈을 섞은 우회 시도도 거절', () => {
    for (const href of [
      'JAVASCRIPT:alert(1)',
      'JaVaScRiPt:alert(1)',
      '  javascript:alert(1)',
      'java\tscript:alert(1)',
      'java\nscript:alert(1)',
    ]) {
      expect(isSafeHref(href), JSON.stringify(href)).toBe(false)
    }
  })

  it('상대 경로·앵커·빈 값·undefined·해석 불가 값은 거절', () => {
    for (const href of [
      '/projects',
      '#section',
      '',
      'example.com',
      'http://',
      '//example.com',
    ]) {
      expect(isSafeHref(href), href).toBe(false)
    }
    expect(isSafeHref(undefined)).toBe(false)
  })
})
