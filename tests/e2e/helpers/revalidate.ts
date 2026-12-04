/**
 * 재검증 API(`POST /api/revalidate`) 호출 도우미
 *
 * 앱의 rate limit은 `x-forwarded-for`의 첫 값(없으면 'unknown')으로 클라이언트를 구분하고 분당 10회까지 허용한다.
 * 모든 테스트가 같은 로컬 주소에서 오면 서로의 횟수를 소진해 429가 섞이므로, 테스트마다 서로 다른
 * 가짜 클라이언트 주소(문서용 예약 대역 203.0.113.0/24)를 헤더로 보낸다. 429를 확인하는 테스트도 자기 주소만 쓴다.
 */

import type { APIRequestContext, APIResponse } from '@playwright/test'
import { E2E_REVALIDATE_SECRET } from '@tests/e2e/support/e2e-config'

/** 재검증 API 경로 */
export const REVALIDATE_PATH = '/api/revalidate'

/** 시크릿 헤더 이름 (`src/lib/constants.ts`의 `REVALIDATE_HEADER`와 같은 값) */
export const SECRET_HEADER = 'x-revalidate-secret'

/** 서버에 설정된 올바른 시크릿 (E2E가 앱에 넘기는 가짜 값) */
export const VALID_SECRET = E2E_REVALIDATE_SECRET

export interface PostRevalidateOptions {
  /** 이 요청을 보내는 것처럼 보일 가짜 클라이언트 주소 (테스트마다 다르게) */
  ip: string
  /** 시크릿 헤더 값 (null이면 헤더를 보내지 않는다) */
  secret?: string | null
  /** 요청 본문: 문자열은 그대로, 객체는 JSON으로 보낸다 */
  body?: string | object
  /** 추가·덮어쓸 헤더 */
  headers?: Record<string, string>
  /** 쿼리 문자열 */
  query?: string
}

/**
 * 재검증 API에 POST 요청을 보낸다
 * @param request - Playwright API 요청 컨텍스트
 * @param options - 요청 옵션
 */
export async function postRevalidate(
  request: APIRequestContext,
  options: PostRevalidateOptions
): Promise<APIResponse> {
  const { ip, secret = VALID_SECRET, body, headers = {}, query = '' } = options
  return request.post(`${REVALIDATE_PATH}${query}`, {
    headers: {
      'content-type': 'application/json',
      'x-forwarded-for': ip,
      ...(secret === null ? {} : { [SECRET_HEADER]: secret }),
      ...headers,
    },
    data: typeof body === 'string' ? body : JSON.stringify(body ?? {}),
  })
}
