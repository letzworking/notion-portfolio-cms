/**
 * 온디맨드 재검증 요청 검증 테스트 (F010)
 * 본문 스키마(허용 목록), 시크릿 판별·추출·비교, 클라이언트 식별자.
 */

import { describe, expect, it } from 'vitest'
import {
  extractSecret,
  getClientIdentifier,
  isSecretValid,
  isUsableSecret,
  parseRevalidateBody,
} from '@/lib/utils/revalidate-request'

const HEX32 = '0123456789abcdef0123456789abcdef'
const UUID = '01234567-89ab-4def-8123-456789abcdef'

describe('parseRevalidateBody: 허용되는 요청', () => {
  it('태그 projects', () => {
    expect(parseRevalidateBody({ tag: 'projects' })).toEqual({
      success: true,
      data: { tag: 'projects' },
    })
  })

  it('태그 project:{하이픈 없는 32자 id}와 project:{UUID}', () => {
    for (const tag of [`project:${HEX32}`, `project:${UUID}`]) {
      expect(parseRevalidateBody({ tag }), tag).toEqual({
        success: true,
        data: { tag },
      })
    }
  })

  it('대문자 16진수 id도 허용한다', () => {
    const tag = `project:${HEX32.toUpperCase()}`
    expect(parseRevalidateBody({ tag }).success).toBe(true)
  })

  it('경로 /, /projects, /projects/{id}', () => {
    for (const path of [
      '/',
      '/projects',
      `/projects/${HEX32}`,
      `/projects/${UUID}`,
    ]) {
      expect(parseRevalidateBody({ path }), path).toEqual({
        success: true,
        data: { path },
      })
    }
  })

  it('tag와 path를 함께 보낼 수 있다', () => {
    expect(parseRevalidateBody({ tag: 'projects', path: '/projects' })).toEqual(
      {
        success: true,
        data: { tag: 'projects', path: '/projects' },
      }
    )
  })
})

describe('parseRevalidateBody: 거절되는 요청', () => {
  it('허용 목록에 없는 태그', () => {
    for (const tag of [
      'foo',
      'project',
      'project:',
      'project:xyz',
      'Projects',
      'projects ',
      `project:${HEX32}x`,
    ]) {
      expect(parseRevalidateBody({ tag }), tag).toEqual({
        success: false,
        invalidFields: ['tag'],
      })
    }
  })

  it('허용 목록에 없는 경로 (상위 이동·쿼리·끝 슬래시·다른 경로)', () => {
    for (const path of [
      '/admin',
      '/api/revalidate',
      '/projects/',
      '/projects/../admin',
      '/projects?x=1',
      '/projects/not-an-id',
      `/projects/${HEX32}/extra`,
      'projects',
      'https://example.com/',
    ]) {
      expect(parseRevalidateBody({ path }), path).toEqual({
        success: false,
        invalidFields: ['path'],
      })
    }
  })

  it('tag·path가 모두 없으면 body 오류', () => {
    expect(parseRevalidateBody({})).toEqual({
      success: false,
      invalidFields: ['body'],
    })
  })

  it('알 수 없는 필드는 거절하고 필드 이름도 되돌려주지 않는다', () => {
    const result = parseRevalidateBody({ tag: 'projects', secretKey: 'x' })
    expect(result).toEqual({ success: false, invalidFields: ['body'] })
    expect(JSON.stringify(result)).not.toContain('secretKey')
  })

  it('객체가 아닌 본문 (null·문자열·배열·숫자)', () => {
    for (const body of [null, 'projects', ['projects'], 42, true, undefined]) {
      expect(parseRevalidateBody(body), String(body)).toEqual({
        success: false,
        invalidFields: ['body'],
      })
    }
  })

  it('문자열이 아닌 tag·path', () => {
    expect(parseRevalidateBody({ tag: 1 })).toEqual({
      success: false,
      invalidFields: ['tag'],
    })
    expect(parseRevalidateBody({ path: ['/'] })).toEqual({
      success: false,
      invalidFields: ['path'],
    })
  })

  it('tag와 path가 둘 다 잘못되면 둘 다 알린다', () => {
    const result = parseRevalidateBody({ tag: 'x', path: '/y' })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect([...result.invalidFields].sort()).toEqual(['path', 'tag'])
    }
  })

  it('100자를 넘는 태그·경로', () => {
    const longTag = `project:${'a'.repeat(100)}`
    expect(parseRevalidateBody({ tag: longTag })).toEqual({
      success: false,
      invalidFields: ['tag'],
    })
    expect(parseRevalidateBody({ path: `/${'a'.repeat(120)}` })).toEqual({
      success: false,
      invalidFields: ['path'],
    })
  })

  it('실패 결과에는 입력값이 담기지 않는다 (시크릿처럼 보이는 값 포함)', () => {
    const result = parseRevalidateBody({
      tag: 'super-secret-value-123',
      path: '/admin-token-456',
    })
    const json = JSON.stringify(result)
    expect(json).not.toContain('super-secret-value-123')
    expect(json).not.toContain('admin-token-456')
  })
})

describe('isUsableSecret', () => {
  it('미설정·빈 값·너무 짧은 값은 거절', () => {
    expect(isUsableSecret(undefined)).toBe(false)
    expect(isUsableSecret('')).toBe(false)
    expect(isUsableSecret('a'.repeat(15))).toBe(false)
  })

  it('정확히 16자부터 허용', () => {
    expect(isUsableSecret('a'.repeat(16))).toBe(true)
    expect(isUsableSecret('a'.repeat(64))).toBe(true)
  })

  it('자리표시 값(change-me…)은 길이가 충분해도 대소문자 무관하게 거절', () => {
    expect(isUsableSecret('change-me-to-a-long-random-string')).toBe(false)
    expect(isUsableSecret('CHANGE-ME-to-a-long-random-string')).toBe(false)
  })

  it('change-me로 시작하지 않으면 허용', () => {
    expect(isUsableSecret('my-change-me-secret-value')).toBe(true)
  })
})

describe('extractSecret', () => {
  it('x-revalidate-secret 헤더', () => {
    expect(extractSecret(new Headers({ 'x-revalidate-secret': 'abc' }))).toBe(
      'abc'
    )
  })

  it('Authorization: Bearer (대소문자·공백 허용)', () => {
    expect(extractSecret(new Headers({ authorization: 'Bearer abc' }))).toBe(
      'abc'
    )
    expect(
      extractSecret(new Headers({ authorization: 'bearer   abc  ' }))
    ).toBe('abc')
  })

  it('두 헤더가 모두 있으면 x-revalidate-secret이 우선', () => {
    const headers = new Headers({
      'x-revalidate-secret': 'direct',
      authorization: 'Bearer other',
    })
    expect(extractSecret(headers)).toBe('direct')
  })

  it('헤더가 없거나 Bearer 형식이 아니면 빈 문자열', () => {
    expect(extractSecret(new Headers())).toBe('')
    expect(extractSecret(new Headers({ authorization: 'Basic abc' }))).toBe('')
    expect(extractSecret(new Headers({ authorization: 'Bearer' }))).toBe('')
    expect(extractSecret(new Headers({ authorization: 'abc' }))).toBe('')
  })

  it('쿼리 문자열은 지원하지 않는다 (헤더 객체만 본다)', () => {
    // Headers에는 쿼리가 없으므로, URL에 시크릿이 있어도 추출되지 않는다는 규약을 고정한다
    expect(
      extractSecret(new Headers({ referer: 'https://x.test/?secret=abc' }))
    ).toBe('')
  })
})

describe('isSecretValid (상수 시간 비교)', () => {
  const expected = 'correct-horse-battery-staple'

  it('같은 값은 true', () => {
    expect(isSecretValid(expected, expected)).toBe(true)
  })

  it('다른 값은 false', () => {
    expect(isSecretValid('wrong-horse-battery-staple', expected)).toBe(false)
  })

  it('길이가 달라도 예외 없이 false (접두·접미 일치 포함)', () => {
    expect(isSecretValid('', expected)).toBe(false)
    expect(isSecretValid('a', expected)).toBe(false)
    expect(isSecretValid(expected.slice(0, -1), expected)).toBe(false)
    expect(isSecretValid(`${expected}x`, expected)).toBe(false)
    expect(isSecretValid('x'.repeat(10_000), expected)).toBe(false)
  })

  it('대소문자와 공백을 구분한다', () => {
    expect(isSecretValid(expected.toUpperCase(), expected)).toBe(false)
    expect(isSecretValid(` ${expected}`, expected)).toBe(false)
  })

  it('멀티바이트 문자도 비교한다', () => {
    expect(
      isSecretValid('비밀-값-🔑-0123456789', '비밀-값-🔑-0123456789')
    ).toBe(true)
    expect(
      isSecretValid('비밀-값-🔑-0123456780', '비밀-값-🔑-0123456789')
    ).toBe(false)
  })
})

describe('getClientIdentifier', () => {
  it('x-forwarded-for의 첫 값을 쓴다 (공백 제거)', () => {
    const headers = new Headers({
      'x-forwarded-for': ' 203.0.113.7 , 10.0.0.1',
    })
    expect(getClientIdentifier(headers)).toBe('203.0.113.7')
  })

  it('x-forwarded-for가 없으면 x-real-ip', () => {
    expect(
      getClientIdentifier(new Headers({ 'x-real-ip': ' 198.51.100.2 ' }))
    ).toBe('198.51.100.2')
  })

  it('x-forwarded-for가 비어 있으면 x-real-ip로 넘어간다', () => {
    const headers = new Headers({
      'x-forwarded-for': ' ',
      'x-real-ip': '198.51.100.3',
    })
    expect(getClientIdentifier(headers)).toBe('198.51.100.3')
  })

  it('둘 다 없으면 unknown', () => {
    expect(getClientIdentifier(new Headers())).toBe('unknown')
  })

  it('64자로 자른다 (맵 키·로그 폭주 방지)', () => {
    const headers = new Headers({ 'x-forwarded-for': 'a'.repeat(500) })
    expect(getClientIdentifier(headers)).toHaveLength(64)
  })
})
