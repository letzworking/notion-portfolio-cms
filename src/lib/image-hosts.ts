/**
 * 이미지 최적화(next/image)를 허용하는 원격 호스트
 * next.config.ts의 `images.remotePatterns`와 컴포넌트의 최적화 여부 판단이 같은 목록을 쓰도록 분리했다.
 * 이 파일은 `next.config.ts`에서도 불러오므로 다른 모듈을 import하지 않는다.
 */
export const OPTIMIZED_IMAGE_HOSTS = [
  // 노션이 발급하는 파일 URL (약 1시간 뒤 만료되는 임시 주소)
  'prod-files-secure.s3.us-west-2.amazonaws.com',
  's3.us-west-2.amazonaws.com',
  'file.notion.so',
  'www.notion.so',
  // 포트폴리오에서 사용하는 외부 이미지
  'images.unsplash.com',
] as const

/**
 * next/image 최적화를 쓸 수 있는 주소인지 확인
 * 등록되지 않은 호스트를 최적화하려 하면 next/image가 렌더링 중 오류를 던져 페이지가 깨지므로,
 * 목록에 없는 호스트는 `unoptimized`로 원본 그대로 표시한다.
 * @param url - 이미지 주소
 */
export function isOptimizedImageUrl(url: string): boolean {
  try {
    const { protocol, hostname } = new URL(url)
    return (
      protocol === 'https:' &&
      (OPTIMIZED_IMAGE_HOSTS as readonly string[]).includes(hostname)
    )
  } catch {
    return false
  }
}

/** 노션이 발급하는 임시 파일 호스트 (약 1시간 뒤 만료되는 서명 URL) */
const NOTION_FILE_HOSTS: readonly string[] = [
  'prod-files-secure.s3.us-west-2.amazonaws.com',
  's3.us-west-2.amazonaws.com',
  'file.notion.so',
  'www.notion.so',
]

/**
 * 노션이 발급한 만료성 파일 URL인지 확인
 * 호스트가 노션 파일 호스트이거나, S3 서명 파라미터(`X-Amz-Signature`)가 붙어 있으면 만료되는 주소로 본다.
 * 해석할 수 없는 값도 안전하게 true로 취급한다 (OG 이미지로 쓰지 않기 위함).
 * @param url - 이미지 주소
 */
export function isNotionFileUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    if (NOTION_FILE_HOSTS.includes(parsed.hostname)) return true
    return parsed.searchParams.has('X-Amz-Signature')
  } catch {
    return true
  }
}
