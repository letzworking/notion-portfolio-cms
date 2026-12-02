import type { Metadata } from 'next'
import Link from 'next/link'
import { FolderKanban, Home } from 'lucide-react'
import { PageState } from '@/components/layout/page-state'
import { Button } from '@/components/ui/button'

/** 404 메타데이터 (Next가 noindex를 함께 출력한다) */
export const metadata: Metadata = { title: '페이지를 찾을 수 없습니다' }

/**
 * 전역 404 - 존재하지 않는 경로 접근 또는 notFound() 호출 시 표시
 * 레이아웃의 main 안에서 렌더링되므로 자체 main을 만들지 않는다.
 */
export default function NotFound() {
  return (
    <PageState
      code="404"
      title="페이지를 찾을 수 없습니다"
      description="주소가 올바른지 확인해 주세요. 페이지가 삭제되었거나 이동되었을 수 있습니다."
      actions={
        <>
          <Button asChild>
            <Link href="/">
              <Home aria-hidden="true" />
              홈으로
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/projects">
              <FolderKanban aria-hidden="true" />
              프로젝트 목록
            </Link>
          </Button>
        </>
      }
    />
  )
}
