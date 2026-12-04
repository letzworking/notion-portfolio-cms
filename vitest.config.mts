import { defineConfig } from 'vitest/config'

/**
 * 단위 테스트 설정 (Vitest)
 * - 대상: 노션 호출·Next 런타임 없이 동작하는 순수 함수 (tests/unit)
 * - `@/`·`@tests/` 경로 별칭은 tsconfig.json의 paths를 그대로 사용한다 (Vite 내장 기능)
 * - 패키지가 CommonJS라 ESM 설정 파일은 `.mts` 확장자를 쓴다
 * - E2E는 Playwright 러너가 담당한다 (Task 027, tests/e2e)
 */
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'html'],
      reportsDirectory: 'coverage',
      // 순수 함수 대상: src/lib/filters.ts는 utils 밖에 있어 두 패턴을 모두 적는다
      include: ['src/lib/filters.ts', 'src/lib/utils/**'],
      // 임계값: 미달하면 `npm run test:coverage`가 실패한다 (CI에서 커버리지 하락을 막는다)
      // 대상 전체의 합산 기준이라 새 순수 함수를 utils에 추가하면 테스트도 함께 추가해야 한다
      thresholds: {
        lines: 90,
        branches: 80,
      },
    },
  },
})
