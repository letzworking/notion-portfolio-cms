/**
 * E2E 사전 점검: 스텁 서버가 떠 있는지 확인한다
 *
 * 스텁이 없으면 앱이 노션 대신 존재하지 않는 주소를 호출해 테스트가 영문 연결 오류나
 * 알 수 없는 화면 실패로 끝난다. 그 전에 원인과 해결 방법을 알려 주는 메시지로 먼저 실패시킨다.
 */

import type { StubScenario } from '../notion-stub/scenarios'

/** 스텁에 연결할 수 없을 때의 안내 메시지 */
export function buildStubUnreachableMessage(
  stubUrl: string,
  scenario: StubScenario
): string {
  return [
    `노션 스텁 서버(${stubUrl})에 연결할 수 없습니다.`,
    '- 보통은 `npm run test:e2e`가 스텁과 앱을 함께 띄웁니다. 그 명령으로 실행하세요.',
    `- 직접 \`playwright test\`를 실행한다면 먼저 스텁을 띄워야 합니다: STUB_SCENARIO=${scenario} npx tsx tests/e2e/notion-stub/start.ts`,
    '- 포트를 바꿨다면 E2E_STUB_PORT가 앱을 띄울 때 쓴 값과 같은지 확인하세요.',
  ].join('\n')
}

/**
 * 스텁이 응답하고 기대한 시나리오로 떠 있는지 확인한다
 * @param stubUrl - 스텁 주소
 * @param expectedScenario - 기대하는 시나리오
 * @param timeoutMs - 연결 대기 시간
 * @throws 연결 실패·응답 이상·시나리오 불일치 시 원인을 설명하는 오류
 */
export async function assertStubReachable(
  stubUrl: string,
  expectedScenario: StubScenario,
  timeoutMs = 3000
): Promise<void> {
  let response: Response
  try {
    response = await fetch(`${stubUrl}/__health`, {
      signal: AbortSignal.timeout(timeoutMs),
    })
  } catch {
    throw new Error(buildStubUnreachableMessage(stubUrl, expectedScenario))
  }

  if (!response.ok) {
    throw new Error(
      `${stubUrl}가 스텁 서버로 응답하지 않습니다 (상태 코드 ${response.status}). 다른 프로그램이 같은 포트를 쓰고 있는지 확인하세요.`
    )
  }

  const body = (await response.json().catch(() => null)) as {
    scenario?: string
  } | null
  if (body?.scenario !== expectedScenario) {
    throw new Error(
      `스텁 시나리오가 다릅니다: 기대 "${expectedScenario}", 실제 "${body?.scenario ?? '알 수 없음'}". E2E_SCENARIO와 스텁의 STUB_SCENARIO를 같게 맞추세요.`
    )
  }
}
