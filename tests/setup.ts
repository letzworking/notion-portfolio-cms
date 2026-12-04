/**
 * Vitest 공통 설정 (모든 단위 테스트보다 먼저 실행)
 *
 * 1) `src/lib/env.ts`는 import 시점에 환경변수를 즉시 검증한다 (NODE_ENV는 Vitest가 test로 설정).
 *    형식만 맞는 가짜 값을 먼저 넣어 두며, 실제 노션 토큰·DB ID가 아니다.
 *    개발자 PC의 `.env.local` 값에 테스트가 좌우되지 않도록 항상 덮어쓴다.
 * 2) `next/cache`는 Next 런타임 밖에서 동작하지 않으므로 통과 함수 더블로 대체한다.
 *    (`unstable_cache`는 캐시 없이 원본 함수를 그대로 호출)
 */

import { vi } from 'vitest'

process.env.NOTION_API_KEY = 'secret_vitest_dummy_not_a_real_token'
process.env.NOTION_DATABASE_ID = 'ffffffffffffffffffffffffffff0001'
process.env.NEXT_PUBLIC_BASE_URL = 'http://localhost:3000'
process.env.REVALIDATE_SECRET = 'vitest-revalidate-secret-0123456789'
delete process.env.VERCEL_URL
// 배포 환경·스텁 주소가 개발자 PC나 CI 환경에서 새어 들어와 테스트가 좌우되지 않게 비운다
delete process.env.VERCEL_ENV
delete process.env.NOTION_API_BASE_URL

vi.mock('next/cache', () => ({
  unstable_cache: <T>(fn: T): T => fn,
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}))
