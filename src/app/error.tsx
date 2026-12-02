'use client'

import { ErrorState } from '@/components/layout/error-state'

interface ErrorProps {
  error: Error & { digest?: string }
  reset: () => void
}

/** 홈 등 하위 경로에 전용 에러 바운더리가 없는 화면의 공통 에러 바운더리 */
export default function RootError({ error, reset }: ErrorProps) {
  return <ErrorState error={error} reset={reset} />
}
