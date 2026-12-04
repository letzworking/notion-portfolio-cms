/**
 * 오류 처리 보조 유틸 테스트
 * - isNextControlError: Next.js 제어 흐름 오류를 삼키지 않고 다시 던지기 위한 판별
 * - toError: catch에서 받은 unknown 값을 로거가 직렬화할 수 있는 Error로 변환
 */

import { describe, expect, it } from 'vitest'
import { isNextControlError } from '@/lib/utils/next-errors'
import { toError } from '@/lib/utils/to-error'

describe('isNextControlError', () => {
  it('NEXT_ 로 시작하는 digest는 제어 흐름 오류 (notFound·redirect 등)', () => {
    for (const digest of [
      'NEXT_NOT_FOUND',
      'NEXT_REDIRECT;replace;/projects;307;',
      'NEXT_HTTP_ERROR_FALLBACK;404',
      'NEXT_PRIVATE_POSTPONE',
    ]) {
      expect(isNextControlError({ digest }), digest).toBe(true)
    }
  })

  it('동적 렌더링 전환 오류(DYNAMIC_SERVER_USAGE)도 제어 흐름 오류', () => {
    expect(isNextControlError({ digest: 'DYNAMIC_SERVER_USAGE' })).toBe(true)
  })

  it('Error 인스턴스에 digest가 붙은 경우도 인정한다', () => {
    const error = Object.assign(new Error('NEXT_NOT_FOUND'), {
      digest: 'NEXT_NOT_FOUND',
    })
    expect(isNextControlError(error)).toBe(true)
  })

  it('일반 오류·digest가 다른 값·접두만 비슷한 값은 아니다', () => {
    expect(isNextControlError(new Error('노션 API 오류'))).toBe(false)
    expect(isNextControlError({ digest: '1234567890' })).toBe(false)
    expect(isNextControlError({ digest: 'next_not_found' })).toBe(false)
    expect(isNextControlError({ digest: ' NEXT_NOT_FOUND' })).toBe(false)
    expect(isNextControlError({ digest: 'XNEXT_NOT_FOUND' })).toBe(false)
    expect(isNextControlError({ digest: 'DYNAMIC_SERVER_USAGE_EXTRA' })).toBe(
      false
    )
  })

  it('문자열이 아닌 digest는 거절한다', () => {
    for (const digest of [undefined, null, 0, 123, true, {}, ['NEXT_X']]) {
      expect(isNextControlError({ digest }), String(digest)).toBe(false)
    }
  })

  it('null·undefined·원시값을 받아도 예외 없이 false', () => {
    for (const value of [
      null,
      undefined,
      'NEXT_NOT_FOUND',
      42,
      true,
      Symbol('x'),
    ]) {
      expect(() => isNextControlError(value)).not.toThrow()
      expect(isNextControlError(value), String(value)).toBe(false)
    }
  })
})

describe('toError', () => {
  it('Error는 같은 객체를 그대로 돌려준다 (이름·메시지·스택 보존)', () => {
    const original = new TypeError('타입 오류')
    const result = toError(original)
    expect(result).toBe(original)
    expect(result.name).toBe('TypeError')
    expect(result.stack).toBeDefined()
  })

  it('문자열·숫자·객체·null·undefined는 메시지가 문자열화된 Error로 감싼다', () => {
    expect(toError('문자열 오류')).toBeInstanceOf(Error)
    expect(toError('문자열 오류').message).toBe('문자열 오류')
    expect(toError(404).message).toBe('404')
    expect(toError(null).message).toBe('null')
    expect(toError(undefined).message).toBe('undefined')
    expect(toError({ code: 'x' }).message).toBe('[object Object]')
  })

  it('Error 하위 클래스도 그대로 통과한다', () => {
    class NotionError extends Error {}
    const original = new NotionError('하위 클래스')
    expect(toError(original)).toBe(original)
  })
})
