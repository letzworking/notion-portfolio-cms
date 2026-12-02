'use client'

import { useEffect, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Home, RotateCcw, TriangleAlert } from 'lucide-react'
import { PageState } from '@/components/layout/page-state'
import { Button } from '@/components/ui/button'

interface ErrorStateProps {
  /** Next.js error.tsx가 넘겨 주는 오류 (화면에는 노출하지 않고 콘솔에만 기록) */
  error: Error & { digest?: string }
  /** 같은 화면을 다시 렌더링 */
  reset: () => void
  /** 사용자에게 보여 줄 안내 문구 */
  description?: string
  /** 보조 이동 링크 (기본: 홈) */
  backHref?: string
  backLabel?: string
}

/**
 * 에러 바운더리 공통 화면
 * 스택·메시지 같은 내부 정보는 화면에 보여 주지 않는다 (콘솔 기록만 남김).
 * @param error - 발생한 오류
 * @param reset - 다시 시도 핸들러
 */
export function ErrorState({
  error,
  reset,
  description = '잠시 후 다시 시도해 주세요. 문제가 계속되면 나중에 다시 방문해 주세요.',
  backHref = '/',
  backLabel = '홈으로',
}: ErrorStateProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    // 운영 환경에서도 원인 추적이 가능하도록 콘솔에만 남긴다
    console.error(error)
  }, [error])

  /**
   * 다시 시도: 서버 컴포넌트의 오류는 reset()만으로는 서버 데이터를 다시 가져오지 않으므로
   * router.refresh()로 서버 렌더링을 새로 받고 함께 reset()한다.
   */
  const handleRetry = () => {
    startTransition(() => {
      router.refresh()
      reset()
    })
  }

  return (
    <PageState
      role="alert"
      icon={<TriangleAlert className="text-status-stopped h-12 w-12" />}
      title="문제가 발생했습니다"
      description={description}
      actions={
        <>
          <Button onClick={handleRetry} disabled={isPending}>
            <RotateCcw aria-hidden="true" />
            {isPending ? '다시 불러오는 중…' : '다시 시도'}
          </Button>
          <Button asChild variant="outline">
            <Link href={backHref}>
              <Home aria-hidden="true" />
              {backLabel}
            </Link>
          </Button>
        </>
      }
    />
  )
}
