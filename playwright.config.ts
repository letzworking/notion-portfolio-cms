import { defineConfig, devices } from '@playwright/test'
import { resolveE2EConfig } from './tests/e2e/support/e2e-config'

/**
 * E2E 설정 (Playwright)
 *
 * 노션 호출은 서버(Server Component·ISR·sitemap)에서 일어나 브라우저에서 가로챌 수 없으므로,
 * 앱이 노션 대신 로컬 스텁 서버(`tests/e2e/notion-stub`)를 호출하게 하고 그 응답을 시나리오로 바꾼다.
 *
 * - 한 번 실행에 시나리오 하나만 다룬다 (`E2E_SCENARIO`, 기본 normal). 시나리오마다 스텁 응답이 다르고
 *   빌드 시점(ISR·`generateStaticParams`)과 서버 메모리·디스크 캐시에 데이터가 남기 때문에
 *   빌드부터 새로 하고 서버도 새로 띄워야 서로 섞이지 않는다.
 * - 프로젝트: 브라우저 스펙은 모바일 375px·데스크톱 1280px 두 곳에서, `api/` 폴더의 HTTP 스펙은 `api` 프로젝트에서 한 번만 실행한다.
 * - 전체 시나리오는 `npm run test:e2e`(tests/e2e/run-scenarios.ts)가 차례로 실행한다.
 * - 서버 시작 순서: 스텁 → (캐시 정리 + 빌드) → 앱. 빌드 중에도 노션을 조회하므로 스텁이 먼저 떠 있어야 한다.
 * - 빌드 산출물은 `.next`를 쓴다. 개발 서버(`npm run dev`)가 켜져 있으면 먼저 종료한다.
 */

const e2e = resolveE2EConfig()

/** 브라우저 없이 HTTP 응답만 확인하는 스펙의 위치 (`specs/<시나리오>/api/*.spec.ts`) */
const API_SPEC_PATTERN = '**/api/**/*.spec.ts'

export default defineConfig({
  testDir: `./tests/e2e/specs/${e2e.scenario}`,
  testMatch: '**/*.spec.ts',
  globalSetup: './tests/e2e/global-setup.ts',
  // 시나리오·뷰포트를 가로질러 한 앱 서버를 공유하는 읽기 전용 테스트라 병렬 실행해도 안전하다
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // 재시도로 불안정한 테스트를 가리지 않는다 (불안정하면 원인을 고친다)
  retries: 0,
  reporter: [
    ['list'],
    [
      'html',
      { outputFolder: `playwright-report/${e2e.scenario}`, open: 'never' },
    ],
  ],
  outputDir: `test-results/${e2e.scenario}`,
  use: {
    baseURL: e2e.appUrl,
    // 실패했을 때만 추적·스크린샷을 남긴다
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'mobile-375',
      // `api/` 폴더의 스펙은 브라우저가 필요 없고 화면 크기와 무관해 `api` 프로젝트에서 한 번만 실행한다
      testIgnore: API_SPEC_PATTERN,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 375, height: 812 },
      },
    },
    {
      name: 'desktop-1280',
      testIgnore: API_SPEC_PATTERN,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
      },
    },
    {
      // HTTP 응답만 확인하는 스펙 (재검증 API 규약, HTML·RSC·사이트맵·JS 번들의 비공개 정보 검사)
      name: 'api',
      testMatch: API_SPEC_PATTERN,
    },
  ],
  // 이미 떠 있는 서버를 쓰려면 E2E_EXTERNAL_SERVERS=1 (스텁이 없으면 전역 준비가 안내 메시지와 함께 실패한다)
  webServer: e2e.useExternalServers
    ? undefined
    : [
        {
          command: 'npx tsx tests/e2e/notion-stub/start.ts',
          url: `${e2e.stubUrl}/__health`,
          env: {
            STUB_SCENARIO: e2e.scenario,
            STUB_PORT: String(e2e.stubPort),
          },
          timeout: 30_000,
          reuseExistingServer: false,
          stderr: 'pipe',
        },
        {
          command: `node tests/e2e/support/clean-fetch-cache.mjs && npm run build && npm run start -- --port ${e2e.appPort} --hostname 127.0.0.1`,
          url: e2e.appUrl,
          env: e2e.appEnv,
          // 빌드 시간을 포함한다
          timeout: 300_000,
          reuseExistingServer: false,
          stderr: 'pipe',
        },
      ],
})
