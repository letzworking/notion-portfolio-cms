import { revalidatePath, revalidateTag } from 'next/cache'
import { NextResponse, type NextRequest } from 'next/server'
import {
  CACHE_TAGS,
  REVALIDATE_MAX_BODY_BYTES,
  REVALIDATE_RATE_LIMIT,
} from '@/lib/constants'
import { env } from '@/lib/env'
import { logger } from '@/lib/logger'
import { checkRateLimit } from '@/lib/rate-limit'
import {
  extractSecret,
  getClientIdentifier,
  isSecretValid,
  isUsableSecret,
  parseRevalidateBody,
} from '@/lib/utils/revalidate-request'
import { toError } from '@/lib/utils/to-error'

/** 모든 응답에 붙는 공통 헤더 (CORS 허용 헤더는 의도적으로 두지 않는다) */
const BASE_HEADERS = { 'Cache-Control': 'no-store' }

/** JSON 응답 */
function json(body: unknown, status: number, headers?: HeadersInit) {
  return NextResponse.json(body, {
    status,
    headers: { ...BASE_HEADERS, ...headers },
  })
}

/** 400 응답: 어떤 필드가 잘못됐는지만 알리고 입력값은 돌려주지 않는다 */
function invalid(fields: string[]) {
  return json(
    {
      ok: false,
      error: 'INVALID_REQUEST',
      message: `요청 형식이 올바르지 않습니다: ${fields.join(', ')}`,
    },
    400
  )
}

/**
 * 본문을 최대 크기까지만 읽는다 (초과하면 즉시 중단)
 * @returns 본문 문자열, 한도 초과 시 null
 */
async function readBodyLimited(request: NextRequest): Promise<string | null> {
  const declared = Number(request.headers.get('content-length'))
  if (declared > REVALIDATE_MAX_BODY_BYTES) return null
  if (!request.body) return ''

  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > REVALIDATE_MAX_BODY_BYTES) {
      await reader.cancel()
      return null
    }
    chunks.push(value)
  }
  return Buffer.concat(chunks).toString('utf-8')
}

/**
 * 온디맨드 재검증 API - F010
 * 처리 순서: rate limit(429) → 시크릿(401) → 본문 크기·파싱·검증(400) → 재검증(200).
 * rate limit을 인증보다 앞에 두어 시크릿 추측 시도도 제한한다. POST 외 메서드는 405.
 */
export async function POST(request: NextRequest) {
  const { limit, windowMs, globalLimit } = REVALIDATE_RATE_LIMIT
  const perClient = checkRateLimit(
    `revalidate:${getClientIdentifier(request.headers)}`,
    limit,
    windowMs
  )
  const overall = perClient.allowed
    ? checkRateLimit('revalidate:global', globalLimit, windowMs)
    : perClient
  if (!overall.allowed) {
    return json({ ok: false, error: 'TOO_MANY_REQUESTS' }, 429, {
      'Retry-After': String(overall.retryAfter ?? 60),
    })
  }

  // 서버에 시크릿이 없거나 자리표시 값이면 모든 요청을 거절한다 (설정 여부는 응답으로 알리지 않음)
  const expected = env.REVALIDATE_SECRET
  if (!isUsableSecret(expected)) {
    logger.warn('재검증 시크릿이 설정되지 않아 요청을 거절했습니다')
    return json({ ok: false, error: 'UNAUTHORIZED' }, 401)
  }
  if (!isSecretValid(extractSecret(request.headers), expected)) {
    return json({ ok: false, error: 'UNAUTHORIZED' }, 401)
  }

  const raw = await readBodyLimited(request)
  if (raw === null || raw.trim() === '') return invalid(['body'])

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return invalid(['body'])
  }

  const result = parseRevalidateBody(parsed)
  if (!result.success) return invalid(result.invalidFields)

  const { tag, path } = result.data
  try {
    if (tag) revalidateTag(tag)
    // 목록 전체 재검증(`projects`)에는 모든 상세 페이지도 함께 갱신한다.
    // 공개 해제로 404가 캐시된 상세는 태그를 갖지 않아 태그만으로는 다시 공개해도 최대 300초간 404가 남는다.
    if (tag === CACHE_TAGS.PROJECTS) revalidatePath('/projects/[id]', 'page')
    if (path) revalidatePath(path)
  } catch (error) {
    // 원인은 서버 로그에만 남긴다
    logger.error('재검증 실행 실패', undefined, toError(error))
    return json({ ok: false, error: 'REVALIDATE_FAILED' }, 500)
  }

  logger.info('재검증 실행', { tag: tag ?? null, path: path ?? null })
  return json(
    {
      ok: true,
      revalidated: { tags: tag ? [tag] : [], paths: path ? [path] : [] },
      at: new Date().toISOString(),
    },
    200
  )
}

/** POST 외 메서드는 405 (`Allow: POST`) */
function methodNotAllowed() {
  return json({ ok: false, error: 'METHOD_NOT_ALLOWED' }, 405, {
    Allow: 'POST',
  })
}

/** OPTIONS: 허용 메서드만 알린다 (CORS 허용 헤더는 보내지 않아 다른 출처의 브라우저 호출은 막힌다) */
export function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: { ...BASE_HEADERS, Allow: 'POST, OPTIONS' },
  })
}

export const GET = methodNotAllowed
export const PUT = methodNotAllowed
export const PATCH = methodNotAllowed
export const DELETE = methodNotAllowed
