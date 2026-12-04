/**
 * 노션 스텁 서버 실행 진입점 (Playwright webServer가 `tsx`로 실행한다)
 *
 * 환경변수
 * - STUB_SCENARIO: 시나리오 이름 (기본 normal)
 * - STUB_PORT: 포트 (기본 4010)
 * - STUB_DELAY_MS: slow 시나리오의 지연 시간(ms)
 * 시작 실패(잘못된 시나리오·포트 사용 중)는 한국어 메시지를 stderr에 남기고 종료 코드 1로 끝난다.
 */

import { createStubServer } from './server'
import {
  DEFAULT_SLOW_DELAY_MS,
  DEFAULT_STUB_PORT,
  parseStubScenario,
  STUB_SCENARIO_DESCRIPTIONS,
} from './scenarios'

async function main(): Promise<void> {
  const scenario = parseStubScenario(process.env.STUB_SCENARIO)
  const port = Number(process.env.STUB_PORT ?? DEFAULT_STUB_PORT)
  const delayMs = Number(process.env.STUB_DELAY_MS ?? DEFAULT_SLOW_DELAY_MS)

  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`STUB_PORT가 올바르지 않습니다: "${process.env.STUB_PORT}"`)
  }

  const stub = await createStubServer({
    scenario,
    port,
    delayMs,
    log: line => console.log(line),
  })
  console.log(
    `[notion-stub] 시작: ${stub.url} (시나리오: ${scenario} - ${STUB_SCENARIO_DESCRIPTIONS[scenario]})`
  )

  const shutdown = () => {
    stub.close().finally(() => process.exit(0))
  }
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
}

main().catch((error: unknown) => {
  console.error(
    `[notion-stub] 시작 실패: ${error instanceof Error ? error.message : String(error)}`
  )
  process.exit(1)
})
