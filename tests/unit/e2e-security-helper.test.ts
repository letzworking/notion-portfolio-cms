/**
 * E2E 보안 회귀 검사기 테스트 (`tests/e2e/helpers/security.ts`)
 *
 * 검사기가 틀리면 보안 스펙 전체가 의미를 잃는다: 유출을 놓치면(미탐) 통과해서는 안 될 때 통과하고,
 * 정상 응답을 유출로 보면(오탐) 스펙이 불안정해진다. 그래서 양쪽 사례를 빠르게 여기서 먼저 확인한다.
 */

import { describe, expect, it } from 'vitest'
import {
  ALL_LEAK_KINDS,
  BUNDLE_LEAK_KINDS,
  expectNoLeaks,
  findLeaks,
} from '@tests/e2e/helpers/security'
import {
  E2E_NOTION_API_KEY,
  E2E_NOTION_DATABASE_ID,
  E2E_REVALIDATE_SECRET,
  resolveE2EConfig,
} from '@tests/e2e/support/e2e-config'
import {
  PRIVATE_PROPERTY_NAMES,
  PRIVATE_SENTINEL,
} from '@tests/fixtures/notion'

/** 걸린 종류만 모은다 */
function kindsOf(text: string, kinds = ALL_LEAK_KINDS) {
  return findLeaks(text, kinds).map(finding => finding.kind)
}

describe('findLeaks: 비공개 속성명', () => {
  it.each([...PRIVATE_PROPERTY_NAMES])('"%s"가 본문에 있으면 찾는다', name => {
    const findings = findLeaks(`<p>앞 ${name} 뒤</p>`)
    expect(findings).toEqual([{ kind: 'property-name', match: name }])
  })

  it('공개 속성명과 일반 문구는 걸리지 않는다', () => {
    const text = '프로젝트명 내용 개발언어 진행 상태 최근 수정일 핵심 성과 링크'
    expect(findLeaks(text)).toEqual([])
  })
})

describe('findLeaks: 표식·주소', () => {
  it('비공개 속성 값의 표식과 표식 주소의 호스트를 찾는다', () => {
    expect(kindsOf(`${PRIVATE_SENTINEL}-note`)).toEqual(['sentinel'])
    expect(kindsOf('https://private.example.invalid/doc')).toEqual(['sentinel'])
  })
})

describe('findLeaks: 드라이브 경로', () => {
  it('날것·JSON 이스케이프·이중 이스케이프된 윈도우 경로를 모두 찾는다 (미탐 방지)', () => {
    const samples = [
      String.raw`D:\01.Storage\001.Workspace`,
      String.raw`c:\Users\someone\docs`,
      // JSON 문자열 안의 경로 (역슬래시 2개)
      String.raw`{"소스 위치":"D:\\01.Storage\\x"}`,
      // HTML 인라인 스크립트 안의 JSON 문자열 (역슬래시 4개)
      String.raw`self.__next_f.push([1,"D:\\\\01.Storage\\\\x"])`,
    ]
    for (const sample of samples) {
      expect(kindsOf(sample, ['drive-path']), sample).toContain('drive-path')
    }
  })

  it('줄바꿈·따옴표 이스케이프가 붙은 글자는 경로로 오인하지 않는다 (오탐 방지)', () => {
    const samples = [
      // 자바스크립트 문자열의 줄바꿈: 글자 + 콜론 + `\n`
      String.raw`self.__next_f.push([1,"Note:\nfoo\nbar"])`,
      String.raw`label:\tvalue`,
      // JSON 문자열 안의 따옴표 이스케이프
      String.raw`{\"id\":\"x\",\"b\":\"y\"}`,
      String.raw`quote:\"x\"`,
      // 주소·일반 콜론
      'https://example.com/a:b',
      'time 12:30',
    ]
    for (const sample of samples) {
      expect(findLeaks(sample, ['drive-path']), sample).toEqual([])
    }
  })
})

describe('findLeaks: 토큰 모양', () => {
  it('노션 통합 토큰 모양(secret_·ntn_)과 E2E 가짜 토큰을 찾는다', () => {
    expect(kindsOf('Bearer secret_abcdefgh12', ['token'])).toEqual(['token'])
    expect(kindsOf('ntn_abcdefgh1234', ['token'])).toEqual(['token'])
    expect(kindsOf(E2E_NOTION_API_KEY, ['token'])).toEqual(['token'])
  })

  it('짧거나 비슷하게 생긴 문자열은 걸리지 않는다', () => {
    const samples = [
      'secret_a',
      '__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED',
      'secretary_abcdefghij',
      'ntn',
    ]
    for (const sample of samples) {
      expect(findLeaks(sample, ['token']), sample).toEqual([])
    }
  })
})

describe('findLeaks: 서버 전용 값', () => {
  it('앱에 넘기는 가짜 환경변수 값과 스텁 주소를 찾는다', () => {
    const { stubUrl } = resolveE2EConfig()
    for (const value of [
      E2E_NOTION_API_KEY,
      E2E_NOTION_DATABASE_ID,
      E2E_REVALIDATE_SECRET,
      stubUrl,
    ]) {
      expect(kindsOf(`x ${value} y`, ['server-value'])).toEqual([
        'server-value',
      ])
    }
  })
})

describe('findLeaks: 종류 선택과 오탐 점검', () => {
  it('번들용 종류는 속성명·경로를 보지 않는다', () => {
    const text = `${PRIVATE_PROPERTY_NAMES[0]} ${PRIVATE_SENTINEL} D:${String.raw`\01.x`}`
    expect(kindsOf(text, BUNDLE_LEAK_KINDS)).toEqual(['sentinel'])
    expect(kindsOf(text)).toEqual(
      expect.arrayContaining(['property-name', 'sentinel', 'drive-path'])
    )
  })

  it('실제 RSC 페이로드와 비슷한 정상 응답에서는 아무것도 찾지 않는다', () => {
    const payload = [
      String.raw`self.__next_f.push([1,"0:{\"b\":\"build-id\",\"f\":[[\"$\",\"html\",null,{\"lang\":\"ko\"}]]}\n"])`,
      String.raw`self.__next_f.push([1,"a:[\"$\",\"h1\",null,{\"children\":\"샘플 프로젝트 A\"}]\nb:I[1234,[\"/_next/static/chunks/a.js\"],\"default\"]\n"])`,
      '<title>프로젝트 | AI 프로젝트 포트폴리오</title>',
      '<a href="/projects/aaaaaaaa-0000-4000-8000-000000000001">처리 시간 50% 단축</a>',
    ].join('\n')
    expect(findLeaks(payload)).toEqual([])
  })
})

describe('expectNoLeaks', () => {
  it('깨끗하면 통과하고, 유출이 있으면 이름과 종류를 알리며 실패한다', () => {
    expect(() => expectNoLeaks('문제 없음', '/projects')).not.toThrow()
    expect(() =>
      expectNoLeaks(`값 ${PRIVATE_SENTINEL}`, '/projects/x')
    ).toThrow(/\/projects\/x.*sentinel/)
  })

  it('종류를 좁히면 그 종류만 검사한다', () => {
    const text = PRIVATE_PROPERTY_NAMES[0]
    expect(() => expectNoLeaks(text, 'bundle', BUNDLE_LEAK_KINDS)).not.toThrow()
    expect(() => expectNoLeaks(text, 'page')).toThrow(/property-name/)
  })
})
