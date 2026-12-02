'use client'

import { ErrorState } from '@/components/layout/error-state'

interface ErrorProps {
  error: Error & { digest?: string }
  reset: () => void
}

/** 프로젝트 목록 에러 바운더리 */
export default function ProjectsError({ error, reset }: ErrorProps) {
  return (
    <ErrorState
      error={error}
      reset={reset}
      description="프로젝트 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요."
    />
  )
}
