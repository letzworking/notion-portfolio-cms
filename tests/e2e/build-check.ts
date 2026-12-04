/**
 * 스텁 노션으로 일반 빌드를 검증한다 (`npm run test:build`, CI의 build 작업)
 *
 * 순서: `.next` 정리 → 스텁(normal) 기동 → `npm run build` → 스텁이 실제로 호출됐는지 확인 →
 * 공개 프로젝트 상세가 정적으로 만들어졌는지 확인 → 스텁 종료 → `.next` 정리.
 *
 * 왜 따로 두는가
 * - 상세의 `generateStaticParams`·사이트맵은 노션 오류를 삼켜 빌드가 조용히 통과한다. 스텁이 꺼져 있거나
 *   연동이 깨져도 `next build`는 성공하므로, 스텁이 떠 있는 상태에서만 빌드하고 결과(정적 경로)를 직접 확인한다.
 * - E2E 러너도 시나리오마다 빌드하지만 상세는 요청 때 만들어져도 200이라 정적 생성이 깨져도 통과한다.
 *
 * 앱에 넘기는 값은 모두 가짜다 (`support/e2e-config.ts`). 실제 노션 토큰·DB는 쓰지 않는다.
 * 끝나면(실패해도) `.next`를 지운다. 스텁 데이터로 만든 산출물이 이후 일반 빌드에 섞이지 않게 하기 위해서다.
 */

import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { PROJECT_IDS, PUBLIC_IDS_BY_RECENCY } from './helpers/fixtures'
import { createStubServer } from './notion-stub/server'
import { cleanNextOutput } from './support/clean-next-output'
import { resolveE2EConfig } from './support/e2e-config'
import { checkGeneratedDetailRoutes } from './support/static-routes'

const PRERENDER_MANIFEST = path.join('.next', 'prerender-manifest.json')

/** 만들어지면 안 되는 상세 id (비공개·AI 아님) */
const FORBIDDEN_IDS = [PROJECT_IDS.PRIVATE_AI, PROJECT_IDS.NOT_AI]

/** `npm run build`를 실행하고 종료 코드를 돌려준다 */
function runBuild(env: NodeJS.ProcessEnv): Promise<number> {
  return new Promise(resolve => {
    // 인자 없는 단일 명령 문자열이라 셸 인자 이스케이프 문제가 없다 (윈도우의 npm.cmd 때문에 shell 필요)
    const child = spawn('npm run build', {
      stdio: 'inherit',
      shell: true,
      env,
    })
    child.on('exit', code => resolve(code ?? 1))
    child.on('error', error => {
      console.error(
        `[build-check] 빌드를 실행하지 못했습니다: ${error.message}`
      )
      resolve(1)
    })
  })
}

/** 검증을 실행하고 실패 사유 목록을 돌려준다 (비어 있으면 통과) */
async function verifyBuild(): Promise<string[]> {
  const config = resolveE2EConfig({ ...process.env, E2E_SCENARIO: 'normal' })
  const failures: string[] = []

  // 이전 빌드 산출물이 있으면 데이터 캐시를 재사용해 스텁을 거치지 않을 수 있어 처음부터 만든다
  cleanNextOutput(process.cwd())

  const stub = await createStubServer({
    scenario: 'normal',
    port: config.stubPort,
  })
  console.log(`[build-check] 스텁 기동: ${stub.url} (시나리오: normal)`)

  try {
    const code = await runBuild({
      ...process.env,
      ...config.appEnv,
    })
    if (code !== 0) {
      failures.push(`npm run build가 종료 코드 ${code}로 실패했습니다`)
      return failures
    }

    // 1. 빌드가 실제로 스텁에서 데이터를 받았는지 (실제 노션이나 빈 데이터로 통과하는 일을 막는다)
    const requests = stub.getRequests()
    console.log(`[build-check] 빌드 중 스텁이 받은 요청: ${requests.length}건`)
    if (requests.length === 0) {
      failures.push(
        '빌드가 스텁을 한 번도 호출하지 않았습니다 (NOTION_API_BASE_URL 주입이 동작하지 않음)'
      )
    }

    // 2. 공개 프로젝트 상세가 정적으로 만들어졌고, 숨겨야 할 프로젝트는 만들어지지 않았는지
    const manifest: unknown = JSON.parse(
      readFileSync(PRERENDER_MANIFEST, 'utf8')
    )
    const check = checkGeneratedDetailRoutes(
      manifest,
      PUBLIC_IDS_BY_RECENCY,
      FORBIDDEN_IDS
    )
    console.log(
      `[build-check] 정적 생성된 상세 경로: ${check.generatedIds.length}건 (기대 ${PUBLIC_IDS_BY_RECENCY.length}건)`
    )
    if (check.missingIds.length > 0) {
      failures.push(
        `정적으로 만들어져야 할 공개 프로젝트 상세가 없습니다: ${check.missingIds.join(', ')}`
      )
    }
    if (check.unexpectedIds.length > 0) {
      failures.push(
        `비공개·AI 아님 프로젝트의 상세가 정적으로 만들어졌습니다: ${check.unexpectedIds.join(', ')}`
      )
    }
    return failures
  } finally {
    await stub.close()
  }
}

async function main(): Promise<void> {
  let failures: string[]
  try {
    failures = await verifyBuild()
  } catch (error) {
    failures = [error instanceof Error ? error.message : String(error)]
  } finally {
    // 스텁 데이터로 만든 산출물이 이후 일반 빌드·서버에 섞이지 않게 지운다
    try {
      cleanNextOutput(process.cwd())
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      console.warn(
        `[build-check] .next를 지우지 못했습니다. 스텁 데이터가 남아 있으니 직접 삭제해 주세요: ${message}`
      )
    }
  }

  if (failures.length > 0) {
    console.error('\n[build-check] 실패')
    for (const failure of failures) console.error(`- ${failure}`)
    process.exit(1)
  }
  console.log('\n[build-check] 통과')
}

main().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
