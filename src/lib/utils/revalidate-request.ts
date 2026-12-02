/**
 * 온디맨드 재검증 요청 처리용 순수 함수 (F010)
 * Next.js·노션에 의존하지 않아 가짜 입력만으로 단독 검증할 수 있다.
 */

import { createHash, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'
import { REVALIDATE_HEADER } from '@/lib/constants'

/** 노션 page id (하이픈 없는 32자 또는 8-4-4-4-12 형식) */
const ID_PATTERN =
  '[0-9a-fA-F]{32}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}'

/** 허용 태그: `projects` 또는 `project:{id}` */
const TAG_REGEX = new RegExp(`^(projects|project:(${ID_PATTERN}))$`)

/** 허용 경로: `/`, `/projects`, `/projects/{id}` (끝 슬래시·쿼리·상위 경로 이동은 허용하지 않음) */
const PATH_REGEX = new RegExp(`^/(projects(/(${ID_PATTERN}))?)?$`)

/**
 * 재검증 요청 본문 스키마
 * - 허용 목록(화이트리스트)에 있는 태그·경로만 통과한다.
 * - `tag`와 `path` 중 최소 하나가 필요하고, 둘 다 올 수 있다.
 * - 알 수 없는 필드는 거절한다.
 */
export const revalidateRequestSchema = z
  .object({
    tag: z.string().max(100).regex(TAG_REGEX).optional(),
    path: z.string().max(100).regex(PATH_REGEX).optional(),
  })
  .strict()
  .refine(body => body.tag !== undefined || body.path !== undefined, {
    message: 'tag 또는 path가 필요합니다',
  })

export type RevalidateRequest = z.infer<typeof revalidateRequestSchema>

/**
 * 요청 본문을 검증한다. 실패 시 어떤 필드가 잘못됐는지만 돌려주고 입력값은 반사하지 않는다.
 * @param body - JSON으로 파싱된 값
 */
export function parseRevalidateBody(
  body: unknown
):
  | { success: true; data: RevalidateRequest }
  | { success: false; invalidFields: string[] } {
  const result = revalidateRequestSchema.safeParse(body)
  if (result.success) return { success: true, data: result.data }

  const fields = new Set<string>()
  for (const issue of result.error.issues) {
    // 허용 필드(tag·path)가 아니면 입력 키를 되돌려주지 않고 'body'로 일반화한다
    const first = issue.path[0]
    fields.add(first === 'tag' || first === 'path' ? first : 'body')
  }
  return { success: false, invalidFields: [...fields] }
}

/** 자리표시 값이나 너무 짧은 값은 시크릿으로 인정하지 않는다 */
export function isUsableSecret(secret: string | undefined): secret is string {
  return (
    typeof secret === 'string' &&
    secret.length >= 16 &&
    !secret.toLowerCase().startsWith('change-me')
  )
}

/** 요청 헤더에서 시크릿을 꺼낸다 (`x-revalidate-secret` 또는 `Authorization: Bearer`). 쿼리는 지원하지 않는다. */
export function extractSecret(headers: Pick<Headers, 'get'>): string {
  const direct = headers.get(REVALIDATE_HEADER)
  if (direct) return direct

  const authorization = headers.get('authorization') ?? ''
  const match = /^Bearer\s+(.+)$/i.exec(authorization)
  return match ? match[1].trim() : ''
}

/**
 * 시크릿을 상수 시간으로 비교한다.
 * 양쪽을 SHA-256으로 해시해 길이를 같게 만든 뒤 비교하므로 길이 차이도 같은 경로로 처리된다.
 * @param provided - 요청이 보낸 값
 * @param expected - 서버에 설정된 값
 */
export function isSecretValid(provided: string, expected: string): boolean {
  const a = createHash('sha256').update(provided).digest()
  const b = createHash('sha256').update(expected).digest()
  return timingSafeEqual(a, b)
}

/**
 * 요청의 클라이언트 IP를 추정한다 (rate limit 식별자용)
 * 프록시가 붙이는 `x-forwarded-for`의 첫 값 → `x-real-ip` → 'unknown' 순서.
 * 헤더는 위조될 수 있으므로 호출부에서 전역 상한을 함께 적용한다.
 */
export function getClientIdentifier(headers: Pick<Headers, 'get'>): string {
  const forwarded = headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  const value = forwarded || headers.get('x-real-ip')?.trim() || 'unknown'
  // 로그·맵 키 폭주 방지를 위해 길이를 제한한다
  return value.slice(0, 64)
}
