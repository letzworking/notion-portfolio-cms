/**
 * 노션 클라이언트 주소 선택 테스트 (`src/lib/notion.ts`)
 *
 * SDK는 생성 시점의 전역 `fetch`를 잡아 두므로, `notion.ts`를 불러오기 전에 `fetch`를 가짜로 바꾸면
 * 실제로 어떤 주소·헤더로 요청하는지 그대로 확인할 수 있다 (네트워크 호출 없음).
 * - `NOTION_API_BASE_URL`이 없으면 SDK 기본 주소(https://api.notion.com)를 쓴다 (운영 동작 불변)
 * - 있으면 그 주소(로컬 스텁 서버)로 요청한다
 */

import { afterEach, describe, expect, it, vi } from 'vitest'

type EnvOverrides = Record<string, string | undefined>

/** 환경변수를 덮어쓰고 가짜 fetch를 건 상태로 notion.ts를 새로 불러온다 */
async function loadNotion(overrides: EnvOverrides = {}) {
  vi.resetModules()
  for (const [name, value] of Object.entries(overrides)) {
    vi.stubEnv(name, value)
  }

  const fetchMock = vi.fn(
    async () =>
      new Response(JSON.stringify({ object: 'page', id: 'page-1' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
  )
  vi.stubGlobal('fetch', fetchMock)

  const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const { notion } = await import('@/lib/notion')
  return { notion, fetchMock, warnSpy }
}

/** 마지막 요청의 URL과 헤더 */
function getLastRequest(fetchMock: ReturnType<typeof vi.fn>) {
  const [url, init] = fetchMock.mock.calls.at(-1) as [
    string,
    { method: string; headers: Record<string, string> },
  ]
  return { url, method: init.method, headers: init.headers }
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.resetModules()
})

describe('NOTION_API_BASE_URL이 없을 때 (운영과 같은 동작)', () => {
  it('실제 노션 주소(https://api.notion.com)로 요청한다', async () => {
    const { notion, fetchMock } = await loadNotion({
      NOTION_API_BASE_URL: undefined,
    })
    await notion.pages.retrieve({ page_id: 'page-1' })

    expect(getLastRequest(fetchMock).url).toBe(
      'https://api.notion.com/v1/pages/page-1'
    )
  })

  it('빈 문자열도 미설정과 같아 실제 노션 주소를 쓴다', async () => {
    const { notion, fetchMock } = await loadNotion({
      NOTION_API_BASE_URL: '',
    })
    await notion.pages.retrieve({ page_id: 'page-1' })

    expect(getLastRequest(fetchMock).url).toBe(
      'https://api.notion.com/v1/pages/page-1'
    )
  })

  it('인증 토큰과 노션 버전 헤더를 보내고, 스텁 경고 로그는 남기지 않는다', async () => {
    const { notion, fetchMock, warnSpy } = await loadNotion()
    await notion.pages.retrieve({ page_id: 'page-1' })

    const { headers } = getLastRequest(fetchMock)
    expect(headers.authorization).toBe(
      'Bearer secret_vitest_dummy_not_a_real_token'
    )
    expect(headers['Notion-Version']).toBe('2025-09-03')
    expect(warnSpy).not.toHaveBeenCalled()
  })
})

describe('NOTION_API_BASE_URL이 있을 때 (E2E 스텁)', () => {
  it('노션 대신 해당 주소로 요청한다', async () => {
    const { notion, fetchMock } = await loadNotion({
      NOTION_API_BASE_URL: 'http://127.0.0.1:4010',
    })
    await notion.pages.retrieve({ page_id: 'page-1' })

    const { url, method } = getLastRequest(fetchMock)
    expect(url).toBe('http://127.0.0.1:4010/v1/pages/page-1')
    expect(method).toBe('GET')
  })

  it('끝 슬래시가 있어도 `//v1`이 생기지 않는다', async () => {
    const { notion, fetchMock } = await loadNotion({
      NOTION_API_BASE_URL: 'http://127.0.0.1:4010/',
    })
    await notion.pages.retrieve({ page_id: 'page-1' })

    expect(getLastRequest(fetchMock).url).toBe(
      'http://127.0.0.1:4010/v1/pages/page-1'
    )
  })

  it('스텁을 쓴다는 경고 로그를 한 번 남기고, 토큰은 로그에 담지 않는다', async () => {
    const { warnSpy } = await loadNotion({
      NOTION_API_BASE_URL: 'http://127.0.0.1:4010',
    })

    // 개발 환경 로거는 메시지 줄과 Context 줄을 따로 출력하므로 호출 횟수가 아니라 로그 건수로 센다
    const printed = warnSpy.mock.calls.map(args =>
      args
        .map(arg => (typeof arg === 'string' ? arg : JSON.stringify(arg)))
        .join(' ')
    )
    expect(printed.filter(line => line.includes('스텁'))).toHaveLength(1)
    const output = printed.join(' | ')
    expect(output).toContain('http://127.0.0.1:4010')
    expect(output).not.toContain('secret_vitest_dummy_not_a_real_token')
  })

  it('보안: 프로덕션(VERCEL_ENV=production)이면 모듈 로딩 자체가 실패해 요청이 나가지 않는다', async () => {
    vi.resetModules()
    vi.stubEnv('VERCEL_ENV', 'production')
    vi.stubEnv('NOTION_API_BASE_URL', 'http://127.0.0.1:4010')
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    await expect(import('@/lib/notion')).rejects.toThrow(/NOTION_API_BASE_URL/)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
