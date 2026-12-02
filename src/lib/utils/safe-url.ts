/**
 * 외부 링크 주소 검사 유틸리티
 * 노션에서 가져온 주소가 `javascript:` 같은 위험한 프로토콜이면 링크로 렌더링하지 않는다.
 */

/** 링크로 허용하는 프로토콜 */
const SAFE_LINK_PROTOCOLS = ['http:', 'https:', 'mailto:']

/**
 * 링크 주소가 안전한지 확인
 * @param href - 검사할 주소
 * @returns http·https·mailto 절대 주소이면 true
 */
export function isSafeHref(href: string | undefined): href is string {
  if (!href) return false
  try {
    return SAFE_LINK_PROTOCOLS.includes(new URL(href).protocol)
  } catch {
    return false
  }
}
