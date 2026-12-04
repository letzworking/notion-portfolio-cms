/**
 * 비공개 정보 유출 검사 (보안 회귀)
 *
 * 응답 본문(HTML·RSC 페이로드·사이트맵·클라이언트 JS)에 사이트가 보여 주면 안 되는 값이 있는지 찾는다.
 * 검사 대상은 다섯 가지다.
 * - property-name: 노션 DB의 내부 관리용 속성명 (`PRIVATE_PROPERTY_NAMES`)
 * - sentinel: 비공개 속성 주입 픽스처가 값으로 쓰는 표식 (`PRIVATE_SENTINEL`)
 * - drive-path: 윈도우 드라이브 경로 (소스·문서 위치 속성에 실제로 들어 있던 형태)
 * - token: 노션 통합 토큰 모양 (`secret_…`, `ntn_…`)
 * - server-value: 서버 전용 환경변수 값 (E2E가 앱에 넘기는 가짜 값과 스텁 주소)
 */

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

export type LeakKind =
  | 'property-name'
  | 'sentinel'
  | 'drive-path'
  | 'token'
  | 'server-value'

/** 찾아낸 유출 한 건 */
export interface LeakFinding {
  kind: LeakKind
  /** 걸린 문자열 (진단용) */
  match: string
}

/** 모든 검사 종류 */
export const ALL_LEAK_KINDS: readonly LeakKind[] = [
  'property-name',
  'sentinel',
  'drive-path',
  'token',
  'server-value',
]

/** 클라이언트 JS에는 속성명·경로 검사가 맞지 않는다 (번들 문자열과 우연히 겹칠 수 있음) */
export const BUNDLE_LEAK_KINDS: readonly LeakKind[] = [
  'sentinel',
  'token',
  'server-value',
]

/**
 * 윈도우 드라이브 경로 (`D:\01.Storage`, JSON·JS 문자열로 이스케이프된 `D:\\01.Storage` 포함)
 * 이스케이프 시퀀스(`\n`·`\t`·`\"` 등)와 헷갈리지 않도록 역슬래시 뒤 첫 글자가 이스케이프 문자가 아닐 때만 인정한다.
 * (RSC 페이로드에는 "Note:\n…" 같은 줄바꿈이 흔해 이 구분이 없으면 오탐이 난다)
 */
const DRIVE_PATH_PATTERN = /\b[A-Za-z]:\\{1,4}(?![nrtbfu"/\\])[A-Za-z0-9_.-]/g

/** 노션 통합 토큰 모양: 옛 형식 `secret_…`, 새 형식 `ntn_…` */
const TOKEN_PATTERN = /\b(?:secret|ntn)_[A-Za-z0-9_]{8,}/g

/** 서버에서만 알아야 하는 값 (앱에 넘기는 가짜 환경변수와 스텁 주소) */
function getServerOnlyValues(): string[] {
  const { stubUrl } = resolveE2EConfig()
  return [
    E2E_NOTION_API_KEY,
    E2E_NOTION_DATABASE_ID,
    E2E_REVALIDATE_SECRET,
    stubUrl,
  ]
}

/** 문자열에서 정규식에 걸리는 모든 값을 모은다 */
function collectMatches(text: string, pattern: RegExp): string[] {
  return [...text.matchAll(pattern)].map(match => match[0])
}

/**
 * 본문에서 유출을 찾는다
 * @param text - 검사할 응답 본문
 * @param kinds - 검사 종류 (기본: 전체)
 * @returns 찾아낸 유출 목록 (없으면 빈 배열)
 */
export function findLeaks(
  text: string,
  kinds: readonly LeakKind[] = ALL_LEAK_KINDS
): LeakFinding[] {
  const findings: LeakFinding[] = []
  const add = (kind: LeakKind, matches: string[]) => {
    for (const match of matches) findings.push({ kind, match })
  }

  if (kinds.includes('property-name')) {
    add(
      'property-name',
      PRIVATE_PROPERTY_NAMES.filter(name => text.includes(name))
    )
  }
  if (kinds.includes('sentinel')) {
    // 표식 값과, 표식이 들어 있던 주소의 호스트 모두 본다
    add(
      'sentinel',
      [PRIVATE_SENTINEL, 'private.example.invalid'].filter(value =>
        text.includes(value)
      )
    )
  }
  if (kinds.includes('drive-path')) {
    add('drive-path', collectMatches(text, DRIVE_PATH_PATTERN))
  }
  if (kinds.includes('token')) {
    add('token', collectMatches(text, TOKEN_PATTERN))
  }
  if (kinds.includes('server-value')) {
    add(
      'server-value',
      getServerOnlyValues().filter(value => text.includes(value))
    )
  }
  return findings
}

/**
 * 본문에 유출이 없음을 단언한다. 실패하면 어느 응답(`label`)에서 무엇이 걸렸는지 보여 준다.
 * Playwright에 의존하지 않도록 일반 오류를 던진다 (스펙에서 던지면 해당 테스트가 실패한다).
 * @param text - 검사할 응답 본문
 * @param label - 실패 메시지에 쓸 이름 (URL 등)
 * @param kinds - 검사 종류 (기본: 전체)
 */
export function expectNoLeaks(
  text: string,
  label: string,
  kinds: readonly LeakKind[] = ALL_LEAK_KINDS
): void {
  const findings = findLeaks(text, kinds)
  if (findings.length > 0) {
    throw new Error(
      `${label}에서 비공개 정보가 발견됨: ${JSON.stringify(findings)}`
    )
  }
}
