/**
 * 사이트 기준 URL (metadataBase, sitemap, robots, canonical에서 공유)
 * 우선순위: NEXT_PUBLIC_BASE_URL → VERCEL_URL(https 부여) → http://localhost:3000
 *
 * `@/lib/env`를 import하지 않는다: env.ts는 노션 키가 없으면 파싱에서 던지므로,
 * 루트 레이아웃이 노션 키에 의존하면 404 같은 정적 페이지까지 깨질 수 있다.
 */

/** 로컬 개발·프로덕션 빌드 기본 주소 */
const FALLBACK_BASE_URL = 'http://localhost:3000'

/** 값을 절대 URL 문자열로 정규화 (해석 불가면 null, 끝 슬래시 제거) */
function normalizeBaseUrl(value: string | undefined): string | null {
  const trimmed = value?.trim()
  if (!trimmed) return null
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url.origin + url.pathname.replace(/\/+$/, '')
  } catch {
    return null
  }
}

/**
 * 사이트 기준 URL을 반환한다 (끝 슬래시 없음)
 * @param env - 환경변수 (테스트에서 주입, 기본은 process.env)
 */
export function getBaseUrl(
  env: Record<string, string | undefined> = process.env
): string {
  const explicit = normalizeBaseUrl(env.NEXT_PUBLIC_BASE_URL)
  if (explicit) return explicit

  const vercelHost = env.VERCEL_URL?.trim()
  if (vercelHost) {
    // VERCEL_URL은 프로토콜 없는 호스트명으로 제공된다
    const fromVercel = normalizeBaseUrl(
      /^https?:\/\//.test(vercelHost) ? vercelHost : `https://${vercelHost}`
    )
    if (fromVercel) return fromVercel
  }

  return FALLBACK_BASE_URL
}
