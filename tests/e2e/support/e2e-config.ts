/**
 * E2E 실행 설정 (Playwright 설정·전역 준비·실행 스크립트가 함께 쓴다)
 *
 * 환경변수
 * - E2E_SCENARIO: 스텁 시나리오 (기본 normal)
 * - E2E_APP_PORT: 앱 포트 (기본 4000)
 * - E2E_STUB_PORT: 스텁 포트 (기본 4010)
 * - E2E_EXTERNAL_SERVERS=1: 서버를 띄우지 않고 이미 떠 있는 스텁·앱을 사용
 *
 * 앱에 넘기는 값은 모두 가짜다. 개발자 PC의 `.env.local`(실제 토큰)은 프로세스 환경변수가
 * 우선하므로 이 값들로 덮어써지고, 실제 토큰이 스텁이나 E2E 빌드에 들어가지 않는다.
 */

import {
  DEFAULT_STUB_PORT,
  parseStubScenario,
  type StubScenario,
} from '../notion-stub/scenarios'

/** 앱을 띄우는 기본 포트 (개발 서버 3000과 겹치지 않게) */
export const E2E_DEFAULT_APP_PORT = 4000

/** 로컬 호스트 (스텁 허용 호스트이며 IPv6 해석 문제를 피하려고 localhost 대신 IP를 쓴다) */
export const E2E_HOST = '127.0.0.1'

/** 가짜 값: 형식만 env.ts 검증을 통과하며 실제 토큰·DB ID가 아니다 */
export const E2E_NOTION_API_KEY = 'secret_e2e_stub_dummy_token_not_real'
export const E2E_NOTION_DATABASE_ID = 'eeeeeeeeeeeeeeeeeeeeeeeeeeee0001'
export const E2E_REVALIDATE_SECRET = 'e2e-revalidate-secret-0123456789'

export interface E2EConfig {
  scenario: StubScenario
  appPort: number
  appUrl: string
  stubPort: number
  stubUrl: string
  /** 앱(빌드·기동)에 넘길 환경변수 */
  appEnv: Record<string, string>
  /** 서버를 띄우지 않고 이미 떠 있는 서버를 쓰는지 */
  useExternalServers: boolean
}

/** 포트 환경변수를 정수로 읽는다 (잘못된 값이면 변수 이름을 알려 준다) */
function readPort(
  name: string,
  value: string | undefined,
  fallback: number
): number {
  if (value === undefined || value === '') return fallback
  const port = Number(value)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`${name}가 올바른 포트 번호가 아닙니다: "${value}"`)
  }
  return port
}

/**
 * 환경변수에서 E2E 설정을 만든다
 * @param env - 환경변수 (기본: process.env)
 */
export function resolveE2EConfig(
  env: Record<string, string | undefined> = process.env
): E2EConfig {
  const scenario = parseStubScenario(env.E2E_SCENARIO || undefined)
  const appPort = readPort(
    'E2E_APP_PORT',
    env.E2E_APP_PORT,
    E2E_DEFAULT_APP_PORT
  )
  const stubPort = readPort(
    'E2E_STUB_PORT',
    env.E2E_STUB_PORT,
    DEFAULT_STUB_PORT
  )
  if (appPort === stubPort) {
    throw new Error('E2E_APP_PORT와 E2E_STUB_PORT는 서로 달라야 합니다')
  }

  const appUrl = `http://${E2E_HOST}:${appPort}`
  const stubUrl = `http://${E2E_HOST}:${stubPort}`

  return {
    scenario,
    appPort,
    appUrl,
    stubPort,
    stubUrl,
    useExternalServers: env.E2E_EXTERNAL_SERVERS === '1',
    appEnv: {
      NOTION_API_KEY: E2E_NOTION_API_KEY,
      NOTION_DATABASE_ID: E2E_NOTION_DATABASE_ID,
      NEXT_PUBLIC_BASE_URL: appUrl,
      REVALIDATE_SECRET: E2E_REVALIDATE_SECRET,
      NOTION_API_BASE_URL: stubUrl,
      NEXT_TELEMETRY_DISABLED: '1',
    },
  }
}
