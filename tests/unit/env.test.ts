/**
 * 환경변수 스키마 테스트 (`src/lib/env.ts`)
 *
 * env.ts는 import 시점에 즉시 검증하고 스키마를 export하지 않으므로, 소스를 바꾸지 않고
 * 모듈 캐시를 비운 뒤 환경변수를 바꿔 다시 import하는 방식으로 검증한다.
 * Task 023에서 확인한 동작(빈 REVALIDATE_SECRET은 미설정 취급, 빈 NEXT_PUBLIC_BASE_URL은 거부)을 고정한다.
 */

import { afterEach, describe, expect, it, vi } from 'vitest'

type EnvOverrides = Record<string, string | undefined>

/** 환경변수를 덮어쓴 뒤 env.ts를 새로 불러온다 (setup.ts가 넣은 기본값 위에 덮어씀) */
async function loadEnv(overrides: EnvOverrides = {}) {
  vi.resetModules()
  for (const [name, value] of Object.entries(overrides)) {
    vi.stubEnv(name, value)
  }
  return (await import('@/lib/env')).env
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe('REVALIDATE_SECRET', () => {
  it('16자 이상이면 그대로 사용한다', async () => {
    const env = await loadEnv({ REVALIDATE_SECRET: 'a'.repeat(16) })
    expect(env.REVALIDATE_SECRET).toBe('a'.repeat(16))
  })

  it('빈 문자열은 미설정(undefined)으로 취급한다', async () => {
    const env = await loadEnv({ REVALIDATE_SECRET: '' })
    expect(env.REVALIDATE_SECRET).toBeUndefined()
  })

  it('설정하지 않아도 된다 (선택 변수)', async () => {
    const env = await loadEnv({ REVALIDATE_SECRET: undefined })
    expect(env.REVALIDATE_SECRET).toBeUndefined()
  })

  it('15자 이하이면 거부한다', async () => {
    await expect(
      loadEnv({ REVALIDATE_SECRET: 'a'.repeat(15) })
    ).rejects.toThrow(/REVALIDATE_SECRET/)
  })
})

describe('NEXT_PUBLIC_BASE_URL', () => {
  it('설정하지 않으면 기본값 http://localhost:3000', async () => {
    const env = await loadEnv({ NEXT_PUBLIC_BASE_URL: undefined })
    expect(env.NEXT_PUBLIC_BASE_URL).toBe('http://localhost:3000')
  })

  it('올바른 URL은 그대로 사용한다', async () => {
    const env = await loadEnv({ NEXT_PUBLIC_BASE_URL: 'https://example.com' })
    expect(env.NEXT_PUBLIC_BASE_URL).toBe('https://example.com')
  })

  it('빈 문자열은 거부한다 (미설정 취급이 아니라 형식 오류)', async () => {
    await expect(loadEnv({ NEXT_PUBLIC_BASE_URL: '' })).rejects.toThrow(
      /NEXT_PUBLIC_BASE_URL/
    )
  })

  it('URL 형식이 아니면 거부한다', async () => {
    await expect(
      loadEnv({ NEXT_PUBLIC_BASE_URL: 'not a url' })
    ).rejects.toThrow(/NEXT_PUBLIC_BASE_URL/)
  })
})

describe('NOTION_API_KEY', () => {
  it('secret_ 또는 ntn_ 접두를 허용한다', async () => {
    expect(
      (await loadEnv({ NOTION_API_KEY: 'secret_dummy' })).NOTION_API_KEY
    ).toBe('secret_dummy')
    expect(
      (await loadEnv({ NOTION_API_KEY: 'ntn_dummy' })).NOTION_API_KEY
    ).toBe('ntn_dummy')
  })

  it('없거나 비어 있으면 거부한다', async () => {
    await expect(loadEnv({ NOTION_API_KEY: undefined })).rejects.toThrow(
      /NOTION_API_KEY/
    )
    await expect(loadEnv({ NOTION_API_KEY: '' })).rejects.toThrow(
      /NOTION_API_KEY/
    )
  })

  it('접두가 다르면 거부하고, 오류 메시지에 값을 담지 않는다', async () => {
    const wrong = 'wrong-prefix-TOKEN-VALUE-123'
    const error = await loadEnv({ NOTION_API_KEY: wrong }).catch(
      (e: unknown) => e
    )
    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toMatch(/NOTION_API_KEY/)
    expect((error as Error).message).not.toContain(wrong)
  })
})

describe('NOTION_DATABASE_ID', () => {
  it('정확히 32자만 허용한다', async () => {
    const id = 'a'.repeat(32)
    expect((await loadEnv({ NOTION_DATABASE_ID: id })).NOTION_DATABASE_ID).toBe(
      id
    )
    await expect(
      loadEnv({ NOTION_DATABASE_ID: 'a'.repeat(31) })
    ).rejects.toThrow(/NOTION_DATABASE_ID/)
    await expect(
      loadEnv({ NOTION_DATABASE_ID: 'a'.repeat(33) })
    ).rejects.toThrow(/NOTION_DATABASE_ID/)
  })

  it('없으면 거부한다', async () => {
    await expect(loadEnv({ NOTION_DATABASE_ID: undefined })).rejects.toThrow(
      /NOTION_DATABASE_ID/
    )
  })
})

describe('NODE_ENV', () => {
  it('허용된 값(development·production·test)만 받는다', async () => {
    for (const value of ['development', 'production', 'test']) {
      expect((await loadEnv({ NODE_ENV: value })).NODE_ENV, value).toBe(value)
    }
    await expect(loadEnv({ NODE_ENV: 'staging' })).rejects.toThrow(/NODE_ENV/)
  })
})

describe('NOTION_API_BASE_URL (테스트 전용 스텁 주소)', () => {
  it('설정하지 않거나 빈 문자열이면 미설정(undefined)이라 실제 노션을 쓴다', async () => {
    expect(
      (await loadEnv({ NOTION_API_BASE_URL: undefined })).NOTION_API_BASE_URL
    ).toBeUndefined()
    expect(
      (await loadEnv({ NOTION_API_BASE_URL: '' })).NOTION_API_BASE_URL
    ).toBeUndefined()
  })

  it('로컬 호스트 주소를 허용한다 (localhost·127.0.0.1·[::1], http·https, 포트)', async () => {
    for (const url of [
      'http://127.0.0.1:4010',
      'http://localhost:4010',
      'http://[::1]:4010',
      'https://localhost:4443',
      'http://127.0.0.1',
    ]) {
      const env = await loadEnv({ NOTION_API_BASE_URL: url })
      expect(env.NOTION_API_BASE_URL, url).toBe(url)
    }
  })

  it('끝 슬래시는 제거한다 (SDK가 `/v1/`을 이어 붙이므로 `//v1`을 막는다)', async () => {
    expect(
      (await loadEnv({ NOTION_API_BASE_URL: 'http://127.0.0.1:4010/' }))
        .NOTION_API_BASE_URL
    ).toBe('http://127.0.0.1:4010')
    expect(
      (await loadEnv({ NOTION_API_BASE_URL: 'http://127.0.0.1:4010///' }))
        .NOTION_API_BASE_URL
    ).toBe('http://127.0.0.1:4010')
  })

  it('보안: 로컬이 아닌 주소는 거부한다 (토큰이 외부로 나가지 않게)', async () => {
    for (const url of [
      'https://api.notion.com',
      'http://evil.example.com',
      'http://127.0.0.1.evil.com',
      'http://localhost.evil.com',
      'http://localhost@evil.com',
      'http://0.0.0.0:4010',
      'http://192.168.0.10:4010',
    ]) {
      await expect(loadEnv({ NOTION_API_BASE_URL: url }), url).rejects.toThrow(
        /NOTION_API_BASE_URL/
      )
    }
  })

  it('URL 형식이 아니거나 http(s)가 아니면 거부한다', async () => {
    for (const url of ['not a url', 'ftp://localhost:21', 'file:///tmp/x']) {
      await expect(loadEnv({ NOTION_API_BASE_URL: url }), url).rejects.toThrow(
        /NOTION_API_BASE_URL/
      )
    }
  })

  it('보안: VERCEL_ENV=production이면 스텁 주소가 로컬이어도 거부한다', async () => {
    await expect(
      loadEnv({
        VERCEL_ENV: 'production',
        NOTION_API_BASE_URL: 'http://127.0.0.1:4010',
      })
    ).rejects.toThrow(/NOTION_API_BASE_URL.*프로덕션/)
  })

  it('프로덕션이어도 스텁 주소가 없거나 비어 있으면 정상 (운영 동작 불변)', async () => {
    expect(
      (await loadEnv({ VERCEL_ENV: 'production' })).NOTION_API_BASE_URL
    ).toBeUndefined()
    expect(
      (await loadEnv({ VERCEL_ENV: 'production', NOTION_API_BASE_URL: '' }))
        .NOTION_API_BASE_URL
    ).toBeUndefined()
  })

  it('preview·development·미설정 환경에서는 스텁 주소를 쓸 수 있다', async () => {
    for (const vercelEnv of ['preview', 'development', undefined]) {
      const env = await loadEnv({
        VERCEL_ENV: vercelEnv,
        NOTION_API_BASE_URL: 'http://127.0.0.1:4010',
      })
      expect(env.NOTION_API_BASE_URL, String(vercelEnv)).toBe(
        'http://127.0.0.1:4010'
      )
    }
  })

  it('보안: 오류 메시지에 주소 값을 담지 않는다', async () => {
    const leaky = 'http://leak-check-host.example.com:9999'
    const error = await loadEnv({ NOTION_API_BASE_URL: leaky }).catch(
      (e: unknown) => e
    )
    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).not.toContain('leak-check-host')

    const production = await loadEnv({
      VERCEL_ENV: 'production',
      NOTION_API_BASE_URL: 'http://127.0.0.1:45678',
    }).catch((e: unknown) => e)
    expect((production as Error).message).not.toContain('45678')
  })
})

describe('VERCEL_ENV', () => {
  it('설정하지 않아도 되고, 값은 그대로 읽는다', async () => {
    expect(
      (await loadEnv({ VERCEL_ENV: undefined })).VERCEL_ENV
    ).toBeUndefined()
    expect((await loadEnv({ VERCEL_ENV: 'preview' })).VERCEL_ENV).toBe(
      'preview'
    )
  })
})
