/**
 * 노션 스텁 서버 시나리오 정의
 *
 * 서버 컴포넌트·ISR·`generateStaticParams`·sitemap은 서버에서 노션을 호출하므로 브라우저의
 * `page.route`로는 가로챌 수 없다. 그래서 앱이 노션 대신 로컬 스텁 서버를 호출하게 하고,
 * 스텁이 시나리오별로 응답을 바꿔 정상·장애·빈 데이터 상황을 재현한다.
 * 응답 데이터는 단위 테스트와 같은 픽스처(`tests/fixtures/notion`)를 쓴다.
 */

import {
  PRIVATE_INJECTION_FIXTURE_NAME,
  type NotionPageFixtureName,
} from '@tests/fixtures/notion'

/** 시나리오 목록 */
export const STUB_SCENARIOS = [
  'normal',
  'missing-field',
  'private-props',
  'empty',
  'notion-500',
  'rate-limit-429',
  'slow',
] as const

export type StubScenario = (typeof STUB_SCENARIOS)[number]

/** 시나리오별 설명 (실행 로그·문서용) */
export const STUB_SCENARIO_DESCRIPTIONS: Record<StubScenario, string> = {
  normal:
    '공개 프로젝트 3건 (비공개·AI 아님 페이지가 섞여 있어 필터 동작도 확인)',
  'missing-field': '정상 + 프로젝트명이 없는 공개 페이지 1건 (변환에서 건너뜀)',
  'private-props':
    '정상 + 비공개 속성(비고·소스 위치 등)이 담긴 공개 페이지 1건 (화이트리스트가 막는지 확인)',
  empty: '공개 대상이 0건 (비공개·AI 아님 페이지만 존재)',
  'notion-500': '모든 노션 API 호출이 500으로 실패',
  'rate-limit-429': '모든 노션 API 호출이 429(요청 제한)로 실패',
  slow: '정상 데이터를 느리게 응답',
}

/** 느린 응답 시나리오의 기본 지연 시간 (ms) */
export const DEFAULT_SLOW_DELAY_MS = 1500

/** 스텁이 돌려주는 data source id (실제 값이 아닌 가짜) */
export const STUB_DATA_SOURCE_ID = 'dddddddd-0000-4000-8000-000000000001'

/** 스텁 서버를 기본으로 띄우는 포트 */
export const DEFAULT_STUB_PORT = 4010

/** 문자열이 시나리오 이름인지 확인 */
export function isStubScenario(value: string): value is StubScenario {
  return (STUB_SCENARIOS as readonly string[]).includes(value)
}

/** 시나리오 이름을 검증해 돌려준다 (잘못된 값이면 가능한 값을 안내하는 오류) */
export function parseStubScenario(value: string | undefined): StubScenario {
  const name = value ?? 'normal'
  if (!isStubScenario(name)) {
    throw new Error(
      `알 수 없는 스텁 시나리오입니다: "${name}" (가능한 값: ${STUB_SCENARIOS.join(', ')})`
    )
  }
  return name
}

/** 정상 시나리오의 DB 내용: 공개 대상 3건 + 노션 필터가 걸러야 하는 2건 */
const BASE_PAGE_NAMES: NotionPageFixtureName[] = [
  'published-featured',
  'published-file-image',
  'published-no-cover',
  'unpublished-ai',
  'published-not-ai',
]

/**
 * 시나리오별로 DB에 들어 있는 페이지 (필터 적용 전)
 * 오류·지연 시나리오는 오류 여부나 응답 시간만 다르고 데이터는 정상과 같다.
 */
export function getScenarioPageNames(
  scenario: StubScenario
): NotionPageFixtureName[] {
  switch (scenario) {
    case 'missing-field':
      return [...BASE_PAGE_NAMES, 'invalid-missing-title']
    case 'private-props':
      return [...BASE_PAGE_NAMES, PRIVATE_INJECTION_FIXTURE_NAME]
    case 'empty':
      return ['unpublished-ai', 'published-not-ai']
    default:
      return BASE_PAGE_NAMES
  }
}
