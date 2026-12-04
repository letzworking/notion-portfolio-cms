/**
 * 노션 스텁 서버 계약 테스트
 *
 * E2E는 앱을 빌드해야 해서 느리므로, 스텁이 실제 노션 SDK·앱 서비스 코드와 맞물려 동작하는지
 * 여기서 먼저 빠르게 확인한다 (스텁 응답 구조가 SDK 기대와 어긋나면 E2E 전에 잡힌다).
 * 네트워크는 로컬 루프백만 쓰며 토큰은 모두 가짜다.
 */

import { APIResponseError, Client } from '@notionhq/client'
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { NOTION_PROPS, PORTFOLIO_CATEGORY } from '@/lib/constants'
import {
  createStubServer,
  type StubServer,
} from '@tests/e2e/notion-stub/server'
import {
  PRIVATE_INJECTION_FIXTURE_NAME,
  PRIVATE_PROPERTY_NAMES,
  PRIVATE_SENTINEL,
} from '@tests/fixtures/notion'
import {
  getScenarioPageNames,
  parseStubScenario,
  STUB_DATA_SOURCE_ID,
  STUB_SCENARIOS,
  type StubScenario,
} from '@tests/e2e/notion-stub/scenarios'

const TOKEN = 'secret_contract_test_token_do_not_leak'
const NOTION_VERSION = '2025-09-03'
const ROOT_PAGE_ID = 'aaaaaaaa-0000-4000-8000-000000000001'

/** 앱이 실제로 보내는 공개 대상 필터 (project.service.ts와 같은 형태) */
const APP_FILTER = {
  and: [
    {
      property: NOTION_PROPS.CATEGORY,
      multi_select: { contains: PORTFOLIO_CATEGORY },
    },
    { property: NOTION_PROPS.PUBLISHED, checkbox: { equals: true } },
  ],
}
const APP_SORTS = [
  { timestamp: 'last_edited_time', direction: 'descending' },
] as const

function createClient(stub: StubServer) {
  return new Client({
    auth: TOKEN,
    notionVersion: NOTION_VERSION,
    baseUrl: stub.url,
  })
}

/** SDK를 거치지 않는 원시 요청 (헤더 검증·비정상 요청용) */
function rawFetch(
  stub: StubServer,
  path: string,
  init: RequestInit & { headers?: Record<string, string> } = {}
) {
  return fetch(`${stub.url}${path}`, init)
}

const VALID_HEADERS = {
  authorization: `Bearer ${TOKEN}`,
  'notion-version': NOTION_VERSION,
  'content-type': 'application/json',
}

/** 시나리오별 스텁을 띄우고 테스트가 끝나면 닫는다 */
async function withStub<T>(
  scenario: StubScenario,
  run: (stub: StubServer) => Promise<T>,
  options: { delayMs?: number } = {}
): Promise<T> {
  const stub = await createStubServer({ scenario, ...options })
  try {
    return await run(stub)
  } finally {
    await stub.close()
  }
}

describe('시나리오 정의', () => {
  it('시나리오 이름을 검증하고, 잘못된 값이면 가능한 값을 안내한다', () => {
    expect(parseStubScenario(undefined)).toBe('normal')
    for (const scenario of STUB_SCENARIOS) {
      expect(parseStubScenario(scenario)).toBe(scenario)
    }
    expect(() => parseStubScenario('nope')).toThrow(/nope.*normal/)
  })

  it('시나리오별 DB 내용', () => {
    expect(getScenarioPageNames('normal')).toHaveLength(5)
    expect(getScenarioPageNames('missing-field')).toContain(
      'invalid-missing-title'
    )
    expect(getScenarioPageNames('empty')).toEqual([
      'unpublished-ai',
      'published-not-ai',
    ])
    // 비공개 속성 주입 시나리오: 정상 + 주입 페이지 1건
    expect(getScenarioPageNames('private-props')).toEqual([
      ...getScenarioPageNames('normal'),
      PRIVATE_INJECTION_FIXTURE_NAME,
    ])
    // 오류·지연 시나리오는 데이터가 정상과 같다
    expect(getScenarioPageNames('notion-500')).toEqual(
      getScenarioPageNames('normal')
    )
  })
})

describe('정상 시나리오: 실제 노션 SDK와의 계약', () => {
  let stub: StubServer
  let notion: Client

  beforeAll(async () => {
    stub = await createStubServer({ scenario: 'normal' })
    notion = createClient(stub)
  })
  afterAll(async () => {
    await stub.close()
  })

  it('databases.retrieve: data source 목록을 돌려준다', async () => {
    const database = (await notion.databases.retrieve({
      database_id: 'ffffffffffffffffffffffffffff0001',
    })) as unknown as { data_sources: { id: string }[] }
    expect(database.data_sources[0].id).toBe(STUB_DATA_SOURCE_ID)
  })

  it('dataSources.query: 앱의 필터로 공개 대상 3건만, 최근 수정 순으로 돌려준다', async () => {
    const response = await notion.dataSources.query({
      data_source_id: STUB_DATA_SOURCE_ID,
      page_size: 100,
      filter: APP_FILTER,
      sorts: [...APP_SORTS],
    })

    expect(response.has_more).toBe(false)
    expect(response.next_cursor).toBeNull()
    expect(response.results.map(page => page.id.slice(-4))).toEqual([
      '0001',
      '0002',
      '0003',
    ])
  })

  it('dataSources.query: 필터가 없으면 DB의 모든 페이지 (필터가 실제로 거르고 있다는 증거)', async () => {
    const response = await notion.dataSources.query({
      data_source_id: STUB_DATA_SOURCE_ID,
    })
    expect(response.results).toHaveLength(5)
  })

  it('dataSources.query: page_size·start_cursor로 나누어 조회한다', async () => {
    const first = await notion.dataSources.query({
      data_source_id: STUB_DATA_SOURCE_ID,
      filter: APP_FILTER,
      sorts: [...APP_SORTS],
      page_size: 2,
    })
    expect(first.results).toHaveLength(2)
    expect(first.has_more).toBe(true)
    expect(first.next_cursor).toBe('2')

    const second = await notion.dataSources.query({
      data_source_id: STUB_DATA_SOURCE_ID,
      filter: APP_FILTER,
      sorts: [...APP_SORTS],
      page_size: 2,
      start_cursor: first.next_cursor!,
    })
    expect(second.results).toHaveLength(1)
    expect(second.has_more).toBe(false)
  })

  it('dataSources.query: 모르는 data source id는 404', async () => {
    await expect(
      notion.dataSources.query({
        data_source_id: 'dddddddd-0000-4000-8000-00000000ffff',
      })
    ).rejects.toMatchObject({ status: 404, code: 'object_not_found' })
  })

  it('pages.retrieve: 있는 페이지는 돌려주고, 없는 페이지는 404', async () => {
    const page = await notion.pages.retrieve({ page_id: ROOT_PAGE_ID })
    expect(page.id).toBe(ROOT_PAGE_ID)

    const error = await notion.pages
      .retrieve({ page_id: 'aaaaaaaa-0000-4000-8000-00000000ffff' })
      .catch((e: unknown) => e)
    expect(APIResponseError.isAPIResponseError(error)).toBe(true)
    expect(error).toMatchObject({ status: 404, code: 'object_not_found' })
  })

  it('blocks.children.list: 본문 블록과 하위 블록을 돌려준다', async () => {
    const root = await notion.blocks.children.list({ block_id: ROOT_PAGE_ID })
    expect(root.results).toHaveLength(18)
    expect(root.has_more).toBe(false)

    const nested = await notion.blocks.children.list({
      block_id: 'bbbbbbbb-0000-4000-8000-000000000004',
    })
    expect(nested.results).toHaveLength(1)
  })

  it('blocks.children.list: 페이지 크기보다 많으면 커서로 이어서 조회한다', async () => {
    const first = await notion.blocks.children.list({
      block_id: ROOT_PAGE_ID,
      page_size: 10,
    })
    expect(first.results).toHaveLength(10)
    expect(first.has_more).toBe(true)

    const second = await notion.blocks.children.list({
      block_id: ROOT_PAGE_ID,
      page_size: 10,
      start_cursor: first.next_cursor!,
    })
    expect(second.results).toHaveLength(8)
    expect(second.has_more).toBe(false)
  })

  it('blocks.children.list: 모르는 블록 id는 404, 페이지 크기 범위를 벗어나면 400', async () => {
    await expect(
      notion.blocks.children.list({ block_id: 'unknown-block' })
    ).rejects.toMatchObject({ status: 404 })
    await expect(
      notion.blocks.children.list({ block_id: ROOT_PAGE_ID, page_size: 101 })
    ).rejects.toMatchObject({ status: 400, code: 'validation_error' })
  })
})

describe('요청 검증과 보안', () => {
  let stub: StubServer
  const logLines: string[] = []

  beforeAll(async () => {
    stub = await createStubServer({
      scenario: 'normal',
      log: line => logLines.push(line),
    })
  })
  afterAll(async () => {
    await stub.close()
  })

  it('인증 헤더가 없거나 형식이 다르면 401', async () => {
    for (const authorization of [
      undefined,
      'Bearer wrong_prefix_token',
      'Basic abc',
      '',
    ]) {
      const headers: Record<string, string> = {
        'notion-version': NOTION_VERSION,
      }
      if (authorization !== undefined) headers.authorization = authorization
      const response = await rawFetch(stub, `/v1/pages/${ROOT_PAGE_ID}`, {
        headers,
      })
      expect(response.status, String(authorization)).toBe(401)
      expect((await response.json()).code).toBe('unauthorized')
    }
  })

  it('Notion-Version 헤더가 없으면 400 (SDK 설정이 바뀌면 잡힌다)', async () => {
    const response = await rawFetch(stub, `/v1/pages/${ROOT_PAGE_ID}`, {
      headers: { authorization: `Bearer ${TOKEN}` },
    })
    expect(response.status).toBe(400)
    expect((await response.json()).code).toBe('missing_version')
  })

  it('지원하지 않는 필터·정렬은 조용히 넘기지 않고 400', async () => {
    const post = (body: unknown) =>
      rawFetch(stub, `/v1/data_sources/${STUB_DATA_SOURCE_ID}/query`, {
        method: 'POST',
        headers: VALID_HEADERS,
        body: JSON.stringify(body),
      })

    for (const body of [
      { filter: { property: '카테고리', select: { equals: 'AI' } } },
      { filter: { property: '공개', checkbox: { does_not_equal: true } } },
      { filter: 'invalid' },
      { sorts: [{ property: '프로젝트명', direction: 'ascending' }] },
      { sorts: [{ timestamp: 'created_time', direction: 'ascending' }] },
    ]) {
      const response = await post(body)
      expect(response.status, JSON.stringify(body)).toBe(400)
      expect((await response.json()).code).toBe('validation_error')
    }
  })

  it('JSON이 아닌 본문은 400, 모르는 경로는 404', async () => {
    const broken = await rawFetch(
      stub,
      `/v1/data_sources/${STUB_DATA_SOURCE_ID}/query`,
      { method: 'POST', headers: VALID_HEADERS, body: '{not json' }
    )
    expect(broken.status).toBe(400)
    expect((await broken.json()).code).toBe('invalid_json')

    for (const path of ['/v1/users/me', '/v2/pages/x', '/anything']) {
      const response = await rawFetch(stub, path, { headers: VALID_HEADERS })
      expect(response.status, path).toBe(404)
    }
  })

  it('/__health는 시나리오를, /__requests는 받은 요청 기록을 돌려준다', async () => {
    const notion = createClient(stub)
    await notion.pages.retrieve({ page_id: ROOT_PAGE_ID })

    const health = await (await rawFetch(stub, '/__health')).json()
    expect(health).toEqual({ ok: true, scenario: 'normal' })

    const { requests } = (await (
      await rawFetch(stub, '/__requests')
    ).json()) as {
      requests: { method: string; path: string; status: number }[]
    }
    expect(requests).toContainEqual({
      method: 'GET',
      path: `/v1/pages/${ROOT_PAGE_ID}`,
      status: 200,
    })
    // 보조 엔드포인트 호출은 노션 요청 기록에 섞이지 않는다
    expect(requests.some(request => request.path.startsWith('/__'))).toBe(false)
  })

  it('끝 슬래시 때문에 `//v1`처럼 슬래시가 겹쳐도 같은 경로로 처리한다', async () => {
    const response = await rawFetch(stub, `//v1/pages/${ROOT_PAGE_ID}`, {
      headers: VALID_HEADERS,
    })
    expect(response.status).toBe(200)
  })

  it('보안: 인증 토큰이 요청 기록·로그·응답 본문 어디에도 나타나지 않는다', async () => {
    const notion = createClient(stub)
    const bodies: string[] = []

    // 정상·오류 응답 본문을 모두 모은다
    for (const path of [
      `/v1/pages/${ROOT_PAGE_ID}`,
      '/v1/pages/aaaaaaaa-0000-4000-8000-00000000ffff',
      '/v1/users/me',
    ]) {
      bodies.push(
        await (await rawFetch(stub, path, { headers: VALID_HEADERS })).text()
      )
    }
    await notion.databases.retrieve({ database_id: 'a'.repeat(32) })
    const requestsBody = await (await rawFetch(stub, '/__requests')).text()

    const everything = [...bodies, requestsBody, ...logLines].join(' ')
    expect(logLines.length).toBeGreaterThan(0)
    expect(everything).not.toContain(TOKEN)
    expect(everything.toLowerCase()).not.toContain('bearer')
  })

  it('보안: 로컬 주소에만 바인딩한다', async () => {
    expect(stub.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/)
  })
})

describe('장애·지연·빈 데이터 시나리오', () => {
  it('notion-500: 모든 호출이 500 + 노션 오류 형식', async () => {
    await withStub('notion-500', async stub => {
      const error = await createClient(stub)
        .pages.retrieve({ page_id: ROOT_PAGE_ID })
        .catch((e: unknown) => e)
      expect(error).toMatchObject({
        status: 500,
        code: 'internal_server_error',
      })

      const database = await rawFetch(stub, '/v1/databases/x', {
        headers: VALID_HEADERS,
      })
      expect(database.status).toBe(500)
      expect(stub.getRequests().every(request => request.status === 500)).toBe(
        true
      )
    })
  })

  it('rate-limit-429: 모든 호출이 429 + Retry-After', async () => {
    await withStub('rate-limit-429', async stub => {
      const response = await rawFetch(stub, `/v1/pages/${ROOT_PAGE_ID}`, {
        headers: VALID_HEADERS,
      })
      expect(response.status).toBe(429)
      expect(response.headers.get('retry-after')).toBe('1')
      expect((await response.json()).code).toBe('rate_limited')
    })
  })

  it('slow: 지정한 시간만큼 늦게 정상 응답한다 (헬스 체크는 지연 없음)', async () => {
    await withStub(
      'slow',
      async stub => {
        const healthStart = Date.now()
        await rawFetch(stub, '/__health')
        expect(Date.now() - healthStart).toBeLessThan(100)

        const start = Date.now()
        const response = await rawFetch(stub, `/v1/pages/${ROOT_PAGE_ID}`, {
          headers: VALID_HEADERS,
        })
        expect(response.status).toBe(200)
        expect(Date.now() - start).toBeGreaterThanOrEqual(130)
      },
      { delayMs: 150 }
    )
  })

  it('empty: 공개 대상이 0건 (필터가 모두 거른다)', async () => {
    await withStub('empty', async stub => {
      const response = await createClient(stub).dataSources.query({
        data_source_id: STUB_DATA_SOURCE_ID,
        filter: APP_FILTER,
        sorts: [...APP_SORTS],
      })
      expect(response.results).toEqual([])
      expect(response.has_more).toBe(false)
    })
  })

  it('private-props: 비공개 속성 값이 담긴 공개 페이지가 스텁 응답에 실제로 들어 있다', async () => {
    await withStub('private-props', async stub => {
      const response = await createClient(stub).dataSources.query({
        data_source_id: STUB_DATA_SOURCE_ID,
        filter: APP_FILTER,
        sorts: [...APP_SORTS],
      })
      // 공개 3건 + 주입 1건 (E2E가 "아무것도 안 들어간 데이터"를 검사하는 빈 검증이 되지 않게 한다)
      expect(response.results).toHaveLength(4)

      const raw = JSON.stringify(response.results)
      expect(raw).toContain(PRIVATE_SENTINEL)
      for (const name of PRIVATE_PROPERTY_NAMES) {
        expect(raw).toContain(`"${name}"`)
      }
    })
  })

  it('missing-field: 프로젝트명이 없는 공개 페이지가 하나 더 포함된다', async () => {
    await withStub('missing-field', async stub => {
      const response = await createClient(stub).dataSources.query({
        data_source_id: STUB_DATA_SOURCE_ID,
        filter: APP_FILTER,
        sorts: [...APP_SORTS],
      })
      expect(response.results).toHaveLength(4)
    })
  })
})

describe('시작·종료', () => {
  it('사용 중인 포트로 시작하면 해결 방법을 안내하는 오류', async () => {
    const first = await createStubServer({ scenario: 'normal' })
    try {
      await expect(
        createStubServer({ scenario: 'normal', port: first.port })
      ).rejects.toThrow(/이미 사용 중.*E2E_STUB_PORT/)
    } finally {
      await first.close()
    }
  })

  it('종료하면 더 이상 연결되지 않는다', async () => {
    const stub = await createStubServer({ scenario: 'normal' })
    await stub.close()
    await expect(rawFetch(stub, '/__health')).rejects.toThrow()
  })
})

describe('앱 서비스 코드와의 연동 (스텁 → SDK → 변환 → 서비스)', () => {
  beforeEach(() => {
    vi.spyOn(console, 'info').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
    vi.resetModules()
  })

  /** 스텁 주소를 환경변수로 넣고 서비스 모듈을 새로 불러온다 */
  async function loadService(stub: StubServer) {
    vi.resetModules()
    vi.stubEnv('NOTION_API_BASE_URL', stub.url)
    return import('@/lib/services/project.service')
  }

  it('normal: 공개 프로젝트 3건을 조회하고 비공개·AI 아님은 제외한다', async () => {
    await withStub('normal', async stub => {
      const { getProjects } = await loadService(stub)
      const projects = await getProjects()

      expect(projects.map(project => project.title).sort()).toEqual([
        '샘플 프로젝트 A',
        '샘플 프로젝트 B',
        '샘플 프로젝트 C',
      ])
      // 실제로 스텁을 호출했다
      expect(stub.getRequests().map(r => `${r.method} ${r.path}`)).toContain(
        `POST /v1/data_sources/${STUB_DATA_SOURCE_ID}/query`
      )
    })
  })

  it('normal: 상세 본문을 블록으로 변환한다 (미지원·위험 블록 포함)', async () => {
    await withStub('normal', async stub => {
      const { getProjectBlocks } = await loadService(stub)
      const blocks = await getProjectBlocks(ROOT_PAGE_ID)

      expect(blocks[0]).toMatchObject({
        type: 'heading',
        level: 1,
        text: [{ text: '개요' }],
      })
      expect(blocks.some(block => block.type === 'code')).toBe(true)
      expect(blocks.some(block => block.type === 'table')).toBe(true)
    })
  })

  it('normal: 공개 목록에 없는 id는 노션 본문을 조회하지 않고 빈 배열', async () => {
    await withStub('normal', async stub => {
      const { getProjectBlocks } = await loadService(stub)
      const before = stub.getRequests().length

      await expect(
        getProjectBlocks('aaaaaaaa-0000-4000-8000-000000000004')
      ).resolves.toEqual([])

      const blockRequests = stub
        .getRequests()
        .slice(before)
        .filter(request => request.path.includes('/blocks/'))
      expect(blockRequests).toEqual([])
    })
  })

  it('missing-field: 프로젝트명이 없는 페이지는 건너뛰고 나머지 3건을 보여 준다', async () => {
    await withStub('missing-field', async stub => {
      const { getProjects } = await loadService(stub)
      expect(await getProjects()).toHaveLength(3)
    })
  })

  it('empty: 공개 프로젝트가 0건이어도 오류 없이 빈 목록', async () => {
    await withStub('empty', async stub => {
      const { getProjects } = await loadService(stub)
      await expect(getProjects()).resolves.toEqual([])
    })
  })

  it('private-props: 주입된 비공개 속성은 서비스 결과(목록·본문)에 하나도 남지 않는다', async () => {
    await withStub('private-props', async stub => {
      const { getProjects, getProjectBlocks } = await loadService(stub)
      const projects = await getProjects()

      // 주입 페이지도 공개 대상이라 목록에 있고, 공개 필드만 남는다
      const injected = projects.find(
        project => project.title === '비공개 속성 주입 프로젝트'
      )
      expect(injected).toBeDefined()
      expect(projects).toHaveLength(4)

      const serialized = JSON.stringify(projects)
      expect(serialized).not.toContain(PRIVATE_SENTINEL)
      expect(serialized).not.toContain('private.example.invalid')
      for (const name of PRIVATE_PROPERTY_NAMES) {
        expect(serialized).not.toContain(name)
      }

      const blocks = await getProjectBlocks(injected!.id)
      expect(JSON.stringify(blocks)).not.toContain(PRIVATE_SENTINEL)
    })
  })

  it('notion-500: 이전 성공 데이터가 없으면 일반 오류 메시지로 실패한다 (원인은 노출하지 않음)', async () => {
    await withStub('notion-500', async stub => {
      const { getProjects } = await loadService(stub)
      const error = await getProjects().catch((e: unknown) => e)

      expect(error).toBeInstanceOf(Error)
      expect((error as Error).message).toBe(
        'Notion API 연결 오류가 발생했습니다.'
      )
      expect((error as Error).message).not.toContain('스텁')
    })
  })
})
