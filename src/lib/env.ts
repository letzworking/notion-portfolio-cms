import { z } from 'zod'

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  VERCEL_URL: z.string().optional(),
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
})

export const env = envSchema.parse({
  NODE_ENV: process.env.NODE_ENV,
  VERCEL_URL: process.env.VERCEL_URL,
  NEXT_PUBLIC_BASE_URL: process.env.NEXT_PUBLIC_BASE_URL,
  NOTION_API_KEY: process.env.NOTION_API_KEY,
  NOTION_DATABASE_ID: process.env.NOTION_DATABASE_ID,
  REVALIDATE_SECRET: process.env.REVALIDATE_SECRET,
})

export type Env = z.infer<typeof envSchema>
