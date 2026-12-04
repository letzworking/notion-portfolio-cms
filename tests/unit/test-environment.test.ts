/**
 * 테스트 환경 점검: setup.ts가 주입한 환경변수와 `next/cache` 더블이 동작하는지 확인한다.
 */

import { revalidateTag, unstable_cache } from 'next/cache'
import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe('테스트 환경변수', () => {
  it('setup.ts가 주입한 가짜 값으로 env.ts를 불러온다', async () => {
    const { env } = await import('@/lib/env')
    expect(env.NODE_ENV).toBe('test')
    expect(env.NOTION_API_KEY.startsWith('secret_')).toBe(true)
    expect(env.NOTION_DATABASE_ID).toHaveLength(32)
    expect(env.REVALIDATE_SECRET).toBeDefined()
  })

  it('필수 변수가 없으면 어떤 변수가 문제인지 알려 주며 실패한다', async () => {
    vi.stubEnv('NOTION_API_KEY', '')
    vi.resetModules()
    await expect(import('@/lib/env')).rejects.toThrow(/NOTION_API_KEY/)
  })
})

describe('next/cache 더블', () => {
  it('unstable_cache는 원본 함수를 그대로 호출한다', async () => {
    const fetcher = vi.fn(async (value: number) => value * 2)
    const cached = unstable_cache(fetcher, ['key'])
    expect(await cached(21)).toBe(42)
    expect(fetcher).toHaveBeenCalledWith(21)
  })

  it('revalidateTag는 호출 기록만 남기는 스파이다', () => {
    revalidateTag('projects')
    expect(revalidateTag).toHaveBeenCalledWith('projects')
  })
})
