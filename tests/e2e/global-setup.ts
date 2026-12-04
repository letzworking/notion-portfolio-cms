/**
 * Playwright 전역 준비: 테스트를 시작하기 전에 스텁 서버를 점검한다
 * (webServer가 스텁을 띄운 뒤, 또는 `E2E_EXTERNAL_SERVERS=1`로 직접 띄운 서버를 쓸 때 모두 실행된다)
 */

import { assertStubReachable } from './support/preflight'
import { resolveE2EConfig } from './support/e2e-config'

export default async function globalSetup(): Promise<void> {
  const { stubUrl, scenario } = resolveE2EConfig()
  await assertStubReachable(stubUrl, scenario)
}
