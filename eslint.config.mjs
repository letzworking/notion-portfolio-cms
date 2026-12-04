import { dirname } from 'path'
import { fileURLToPath } from 'url'
import { FlatCompat } from '@eslint/eslintrc'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const compat = new FlatCompat({
  baseDirectory: __dirname,
})

const eslintConfig = [
  ...compat.extends('next/core-web-vitals', 'next/typescript', 'prettier'),
  {
    ignores: [
      'node_modules/**',
      '.next/**',
      'out/**',
      'build/**',
      // 테스트 산출물 (커버리지 HTML 리포트에는 JS가 들어 있어 lint가 깨진다)
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
      'next-env.d.ts',
      'test-notion*.js',
      'test-notion*.mjs',
    ],
  },
]

export default eslintConfig
