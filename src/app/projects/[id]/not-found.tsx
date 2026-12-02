import Link from 'next/link'
import { Home, List } from 'lucide-react'
import { PageState } from '@/components/layout/page-state'
import { Button } from '@/components/ui/button'

/**
 * 프로젝트 상세 404 - 미존재·비공개 프로젝트 id에서 notFound() 호출 시 표시
 * 공개 여부를 구분해 알려주지 않도록 같은 문구를 사용한다.
 */
export default function ProjectNotFound() {
  return (
    <PageState
      code="404"
      title="프로젝트를 찾을 수 없습니다"
      description="존재하지 않거나 공개되지 않은 프로젝트입니다."
      actions={
        <>
          <Button asChild>
            <Link href="/projects">
              <List aria-hidden="true" />
              프로젝트 목록
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/">
              <Home aria-hidden="true" />
              홈으로
            </Link>
          </Button>
        </>
      }
    />
  )
}
