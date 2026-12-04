import { z } from 'zod'

/** 테스트 전용 노션 스텁 서버로 허용하는 호스트 (인증 토큰이 외부 주소로 나가지 않게 로컬만 허용) */
const LOOPBACK_HOSTNAMES = ['localhost', '127.0.0.1', '[::1]']

/** http(s) 로컬 주소인지 확인 */
function isLoopbackUrl(value: string): boolean {
  try {
    const { protocol, hostname } = new URL(value)
    return (
      (protocol === 'http:' || protocol === 'https:') &&
      LOOPBACK_HOSTNAMES.includes(hostname)
    )
  } catch {
    return false
  }
}

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'production', 'test'])
      .default('development'),
    VERCEL_URL: z.string().optional(),
    // Vercel 배포 환경 구분 (production | preview | development). 로컬에서는 없다.
    VERCEL_ENV: z.string().optional(),
    NEXT_PUBLIC_BASE_URL: z
      .string()
      .url()
      .optional()
      .default('http://localhost:3000'),
    NOTION_API_KEY: z
      .string()
      .min(1, 'NOTION_API_KEY는 필수입니다')
      .refine(
        key => key.startsWith('secret_') || key.startsWith('ntn_'),
        'NOTION_API_KEY는 "secret_" 또는 "ntn_"로 시작해야 합니다'
      ),
    NOTION_DATABASE_ID: z
      .string()
      .min(1, 'NOTION_DATABASE_ID는 필수입니다')
      .length(32, 'NOTION_DATABASE_ID는 32자여야 합니다'),
    // 온디맨드 재검증 API 보호 토큰
    // 빈 문자열은 '미설정'으로 취급한다 (미설정이면 재검증 API는 모든 요청을 401로 거절)
    REVALIDATE_SECRET: z.preprocess(
      value => (value === '' ? undefined : value),
      z.string().min(16).optional()
    ),
    // [테스트 전용] 노션 API 대신 호출할 로컬 스텁 서버 주소 (E2E에서만 사용)
    // - 비어 있거나 없으면 SDK 기본 주소(https://api.notion.com)를 쓴다 (운영 동작과 동일)
    // - 로컬 호스트(localhost·127.0.0.1·[::1])만 허용한다 (토큰이 외부로 나가지 않게)
    // - 끝 슬래시는 제거한다
    // - VERCEL_ENV=production이면 아래 refine에서 거부한다
    NOTION_API_BASE_URL: z.preprocess(
      value => (value === '' ? undefined : value),
      z
        .string()
        .url()
        .refine(
          isLoopbackUrl,
          'NOTION_API_BASE_URL은 로컬 호스트(localhost, 127.0.0.1, [::1]) 주소만 허용합니다'
        )
        .transform(value => value.replace(/\/+$/, ''))
        .optional()
    ),
  })
  .refine(
    data => !(data.VERCEL_ENV === 'production' && data.NOTION_API_BASE_URL),
    {
      message:
        'NOTION_API_BASE_URL은 테스트 전용 변수라 프로덕션(VERCEL_ENV=production)에서는 설정할 수 없습니다',
      path: ['NOTION_API_BASE_URL'],
    }
  )

export const env = envSchema.parse({
  NODE_ENV: process.env.NODE_ENV,
  VERCEL_URL: process.env.VERCEL_URL,
  VERCEL_ENV: process.env.VERCEL_ENV,
  NEXT_PUBLIC_BASE_URL: process.env.NEXT_PUBLIC_BASE_URL,
  NOTION_API_KEY: process.env.NOTION_API_KEY,
  NOTION_DATABASE_ID: process.env.NOTION_DATABASE_ID,
  REVALIDATE_SECRET: process.env.REVALIDATE_SECRET,
  NOTION_API_BASE_URL: process.env.NOTION_API_BASE_URL,
})

export type Env = z.infer<typeof envSchema>
