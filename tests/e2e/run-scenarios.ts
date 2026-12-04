/**
 * E2E 시나리오 순차 실행기 (`npm run test:e2e`)
 *
 * 시나리오마다 스텁 응답이 다르고 빌드 시점(ISR·`generateStaticParams`)과 서버 캐시에 데이터가 남으므로,
 * 시나리오 하나당 Playwright를 한 번씩 따로 실행한다 (스텁 → 캐시 정리 + 빌드 → 앱 순서는 playwright.config.ts).
 *
 * 사용법
 * - `npm run test:e2e`                       스펙이 있는 모든 시나리오를 차례로 실행
 * - `npm run test:e2e -- notion-500`         지정한 시나리오만 실행 (여러 개 가능)
 * - `npm run test:e2e -- empty --headed`     `-`로 시작하는 인자는 Playwright에 그대로 전달
 * 하나가 실패해도 나머지를 계속 실행하고, 마지막에 요약을 출력해 하나라도 실패하면 종료 코드 1로 끝난다.
 */

import { spawn } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { STUB_SCENARIOS, type StubScenario } from './notion-stub/scenarios'
import { cleanNextOutput } from './support/clean-next-output'

const SPECS_DIR = path.join(__dirname, 'specs')

/** 스펙 폴더가 있는 시나리오 (정의된 순서대로) */
function listScenariosWithSpecs(): StubScenario[] {
  return STUB_SCENARIOS.filter(scenario => {
    const dir = path.join(SPECS_DIR, scenario)
    return existsSync(dir) && readdirSync(dir).some(f => f.endsWith('.spec.ts'))
  })
}

/** Playwright를 시나리오 하나에 대해 실행하고 종료 코드를 돌려준다 */
function runPlaywright(
  scenario: StubScenario,
  extraArgs: string[]
): Promise<number> {
  return new Promise(resolve => {
    const child = spawn(
      process.execPath,
      [require.resolve('@playwright/test/cli'), 'test', ...extraArgs],
      {
        stdio: 'inherit',
        env: { ...process.env, E2E_SCENARIO: scenario },
      }
    )
    child.on('exit', code => resolve(code ?? 1))
    child.on('error', error => {
      console.error(`[e2e] Playwright를 실행하지 못했습니다: ${error.message}`)
      resolve(1)
    })
  })
}

/**
 * 시나리오 실행이 끝난 뒤 스텁 데이터로 만든 `.next`를 지운다.
 * 남겨 두면 이후 `npm run build`·`start`가 실제 노션 대신 스텁 데이터를 재사용한다.
 * (Ctrl+C로 중단하면 이 정리가 건너뛰어질 수 있다. 그때는 `.next`를 직접 지운다)
 */
function removeStubBuildOutput(): void {
  try {
    if (cleanNextOutput(process.cwd())) {
      console.log(
        '[e2e] 스텁 데이터로 만든 빌드 산출물(.next)을 지웠습니다 (이후 build·start가 스텁 데이터를 재사용하지 않도록)'
      )
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.warn(
      `[e2e] .next를 지우지 못했습니다. 스텁 데이터가 남아 있으니 직접 삭제해 주세요: ${message}`
    )
  }
}

async function main(): Promise<void> {
  const args = process.argv.slice(2)
  const extraArgs = args.filter(arg => arg.startsWith('-'))
  const requested = args.filter(arg => !arg.startsWith('-'))

  const available = listScenariosWithSpecs()
  const scenarios = requested.length > 0 ? requested : available

  const unknown = scenarios.filter(
    name => !(available as string[]).includes(name)
  )
  if (unknown.length > 0) {
    console.error(
      `[e2e] 스펙이 없는 시나리오입니다: ${unknown.join(', ')} (실행 가능: ${available.join(', ')})`
    )
    process.exit(1)
  }

  const results: { scenario: string; code: number; seconds: number }[] = []
  try {
    for (const scenario of scenarios as StubScenario[]) {
      console.log(`\n[e2e] ===== 시나리오: ${scenario} =====`)
      const start = Date.now()
      const code = await runPlaywright(scenario, extraArgs)
      results.push({
        scenario,
        code,
        seconds: Math.round((Date.now() - start) / 1000),
      })
    }
  } finally {
    removeStubBuildOutput()
  }

  console.log('\n[e2e] ===== 요약 =====')
  for (const { scenario, code, seconds } of results) {
    console.log(
      `${code === 0 ? '통과' : '실패'}  ${scenario.padEnd(16)} ${seconds}초`
    )
  }
  process.exit(results.every(result => result.code === 0) ? 0 : 1)
}

main().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
