/**
 * 노션 API 스텁 서버 (E2E·계약 테스트용)
 *
 * 앱이 호출하는 노션 API 4종만 흉내 낸다 (응답 구조는 실제 API를 따르고 값은 모두 가짜 픽스처).
 * - `GET  /v1/databases/:id`             → data source 목록 (`getDataSourceId`)
 * - `POST /v1/data_sources/:id/query`    → 공개 대상 페이지 조회 (필터·정렬·페이지네이션)
 * - `GET  /v1/pages/:id`                 → 페이지 단건
 * - `GET  /v1/blocks/:id/children`       → 본문 블록 (페이지네이션)
 * 보조 엔드포인트: `GET /__health`(시나리오 확인), `GET /__requests`(받은 요청 기록)
 *
 * 보안: 인증 헤더 값은 검사만 하고 저장·로그·응답 어디에도 담지 않는다.
 */

import { randomUUID } from 'node:crypto'
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from 'node:http'
import type { AddressInfo } from 'node:net'
import { loadBlockChildrenMap, loadNotionPage } from '@tests/fixtures/notion'
import type { NotionPage } from '@/types/notion'
import {
  matchesNotionFilter,
  sortNotionPages,
  UnsupportedStubRequestError,
} from './notion-filter'
import {
  DEFAULT_SLOW_DELAY_MS,
  getScenarioPageNames,
  STUB_DATA_SOURCE_ID,
  type StubScenario,
} from './scenarios'

/** 스텁이 받은 요청 기록 (헤더·본문은 담지 않는다) */
export interface StubRequestRecord {
  method: string
  path: string
  status: number
}

export interface StubServerOptions {
  /** 시나리오 (기본 normal) */
  scenario?: StubScenario
  /** 포트 (0이면 비어 있는 포트를 자동 선택, 기본 0) */
  port?: number
  /** 바인딩 호스트 (기본 127.0.0.1, 외부에서 접근할 수 없게 로컬만) */
  host?: string
  /** slow 시나리오의 지연 시간(ms) */
  delayMs?: number
  /** 요청 로그 출력 함수 (기본: 출력 안 함) */
  log?: (line: string) => void
}

export interface StubServer {
  /** 접속 주소 (예: http://127.0.0.1:4010) */
  url: string
  port: number
  scenario: StubScenario
  /** 지금까지 받은 노션 API 요청 기록 */
  getRequests(): StubRequestRecord[]
  close(): Promise<void>
}

/** 노션 오류 응답으로 바꿔 돌려줄 오류 */
class StubHttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly headers: Record<string, string> = {}
  ) {
    super(message)
  }
}

const AUTH_HEADER_PATTERN = /^Bearer (secret_|ntn_)\S+$/

/** 응답 본문을 JSON으로 보낸다 */
function sendJson(
  res: ServerResponse,
  status: number,
  body: unknown,
  headers: Record<string, string> = {}
): void {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    ...headers,
  })
  res.end(JSON.stringify(body))
}

/** 노션 오류 응답 본문 */
function toErrorBody(error: StubHttpError) {
  return {
    object: 'error',
    status: error.status,
    code: error.code,
    message: error.message,
    request_id: randomUUID(),
  }
}

/** 요청 본문을 읽어 JSON으로 해석한다 (본문이 없으면 빈 객체) */
async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  const text = Buffer.concat(chunks).toString('utf8')
  if (!text) return {}
  try {
    return JSON.parse(text)
  } catch {
    throw new StubHttpError(
      400,
      'invalid_json',
      '요청 본문이 올바른 JSON이 아닙니다.'
    )
  }
}

/** 커서(시작 위치) 기반 페이지네이션 (노션의 start_cursor·page_size·has_more·next_cursor 규약) */
function paginate<T>(items: T[], pageSizeRaw: unknown, cursorRaw: unknown) {
  const pageSize = pageSizeRaw === undefined ? 100 : Number(pageSizeRaw)
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
    throw new StubHttpError(
      400,
      'validation_error',
      'page_size는 1~100 사이의 정수여야 합니다.'
    )
  }

  const offset = cursorRaw === undefined ? 0 : Number(cursorRaw)
  if (!Number.isInteger(offset) || offset < 0 || offset > items.length) {
    throw new StubHttpError(
      400,
      'validation_error',
      'start_cursor가 올바르지 않습니다.'
    )
  }

  const end = offset + pageSize
  const hasMore = end < items.length
  return {
    results: items.slice(offset, end),
    has_more: hasMore,
    next_cursor: hasMore ? String(end) : null,
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

/**
 * 노션 스텁 서버를 시작한다
 * @param options - 시나리오·포트 등
 * @returns 주소와 종료 함수
 */
export async function createStubServer(
  options: StubServerOptions = {}
): Promise<StubServer> {
  const scenario = options.scenario ?? 'normal'
  const host = options.host ?? '127.0.0.1'
  const delayMs = options.delayMs ?? DEFAULT_SLOW_DELAY_MS
  const log = options.log ?? (() => {})
  const requests: StubRequestRecord[] = []

  const pages: NotionPage[] = getScenarioPageNames(scenario).map(loadNotionPage)
  const blockChildren = loadBlockChildrenMap()

  /** 노션 API 요청 하나를 처리해 응답 본문을 돌려준다 (오류는 StubHttpError로 던진다) */
  async function handleApi(
    req: IncomingMessage,
    apiPath: string,
    query: URLSearchParams
  ): Promise<unknown> {
    // 인증·버전 헤더 검사 (값은 저장하지 않는다)
    if (!AUTH_HEADER_PATTERN.test(String(req.headers.authorization ?? ''))) {
      throw new StubHttpError(401, 'unauthorized', 'API token is invalid.')
    }
    if (!req.headers['notion-version']) {
      throw new StubHttpError(
        400,
        'missing_version',
        'Notion-Version header failed validation: Notion-Version header should be defined.'
      )
    }

    // 장애 시나리오: 라우팅 전에 모든 호출을 실패시킨다
    if (scenario === 'notion-500') {
      throw new StubHttpError(
        500,
        'internal_server_error',
        '스텁: 의도된 서버 오류입니다.'
      )
    }
    if (scenario === 'rate-limit-429') {
      throw new StubHttpError(
        429,
        'rate_limited',
        'You have been rate limited. Please try again in a few minutes.',
        { 'retry-after': '1' }
      )
    }
    if (scenario === 'slow') await sleep(delayMs)

    const method = req.method ?? 'GET'

    let match = /^databases\/([^/]+)$/.exec(apiPath)
    if (match && method === 'GET') {
      return {
        object: 'database',
        id: match[1],
        data_sources: [{ id: STUB_DATA_SOURCE_ID, name: 'E2E 스텁 DB' }],
        request_id: randomUUID(),
      }
    }

    match = /^data_sources\/([^/]+)\/query$/.exec(apiPath)
    if (match && method === 'POST') {
      if (match[1] !== STUB_DATA_SOURCE_ID) {
        throw new StubHttpError(
          404,
          'object_not_found',
          'Could not find data source. Make sure it is shared with your integration.'
        )
      }
      const body = (await readJsonBody(req)) as Record<string, unknown>
      const matched = sortNotionPages(
        pages.filter(page => matchesNotionFilter(page, body.filter)),
        body.sorts
      )
      return {
        object: 'list',
        ...paginate(matched, body.page_size, body.start_cursor),
        type: 'page_or_data_source',
        page_or_data_source: {},
        request_id: randomUUID(),
      }
    }

    match = /^pages\/([^/]+)$/.exec(apiPath)
    if (match && method === 'GET') {
      const page = pages.find(candidate => candidate.id === match![1])
      if (!page) {
        throw new StubHttpError(
          404,
          'object_not_found',
          'Could not find page. Make sure it is shared with your integration.'
        )
      }
      return page
    }

    match = /^blocks\/([^/]+)\/children$/.exec(apiPath)
    if (match && method === 'GET') {
      const parentId = match[1]
      const isKnownParent =
        parentId in blockChildren || pages.some(page => page.id === parentId)
      if (!isKnownParent) {
        throw new StubHttpError(
          404,
          'object_not_found',
          'Could not find block. Make sure it is shared with your integration.'
        )
      }
      return {
        object: 'list',
        ...paginate(
          blockChildren[parentId] ?? [],
          query.get('page_size') ?? undefined,
          query.get('start_cursor') ?? undefined
        ),
        type: 'block',
        block: {},
        request_id: randomUUID(),
      }
    }

    throw new StubHttpError(404, 'invalid_request_url', 'Invalid request URL.')
  }

  const server: Server = createServer(async (req, res) => {
    // `new URL(req.url, base)`는 `//v1/...`을 호스트가 `v1`인 프로토콜 상대 주소로 해석하므로
    // 요청 대상(경로?쿼리)을 직접 나눈다. SDK가 `//v1`처럼 슬래시를 겹쳐 보내도 같은 경로로 본다.
    const target = req.url ?? '/'
    const queryStart = target.indexOf('?')
    const pathname = (
      queryStart === -1 ? target : target.slice(0, queryStart)
    ).replace(/\/{2,}/g, '/')
    const searchParams = new URLSearchParams(
      queryStart === -1 ? '' : target.slice(queryStart + 1)
    )

    if (pathname === '/__health') {
      sendJson(res, 200, { ok: true, scenario })
      return
    }
    if (pathname === '/__requests') {
      sendJson(res, 200, { scenario, requests })
      return
    }

    let status: number
    try {
      if (!pathname.startsWith('/v1/')) {
        throw new StubHttpError(
          404,
          'invalid_request_url',
          'Invalid request URL.'
        )
      }
      const body = await handleApi(
        req,
        pathname.slice('/v1/'.length),
        searchParams
      )
      status = 200
      sendJson(res, status, body)
    } catch (error) {
      if (error instanceof StubHttpError) {
        status = error.status
        sendJson(res, status, toErrorBody(error), error.headers)
      } else if (error instanceof UnsupportedStubRequestError) {
        // 앱의 쿼리가 스텁이 지원하는 범위를 벗어남: 조용히 넘기지 않고 400으로 알린다
        status = 400
        sendJson(
          res,
          status,
          toErrorBody(new StubHttpError(400, 'validation_error', error.message))
        )
      } else {
        status = 500
        sendJson(
          res,
          status,
          toErrorBody(
            new StubHttpError(500, 'internal_server_error', '스텁 내부 오류')
          )
        )
      }
    }

    const record = { method: req.method ?? 'GET', path: pathname, status }
    requests.push(record)
    log(`[notion-stub] ${record.method} ${record.path} → ${record.status}`)
  })

  await new Promise<void>((resolve, reject) => {
    server.once('error', (error: NodeJS.ErrnoException) => {
      reject(
        error.code === 'EADDRINUSE'
          ? new Error(
              `스텁 서버 포트 ${options.port}이(가) 이미 사용 중입니다. E2E_STUB_PORT로 다른 포트를 지정하거나 해당 포트를 쓰는 프로세스를 종료하세요.`
            )
          : error
      )
    })
    server.listen(options.port ?? 0, host, resolve)
  })

  const { port } = server.address() as AddressInfo
  return {
    url: `http://${host}:${port}`,
    port,
    scenario,
    getRequests: () => [...requests],
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close(error => (error ? reject(error) : resolve()))
        // keep-alive 연결이 남아 종료가 지연되지 않게 한다
        server.closeAllConnections()
      }),
  }
}
