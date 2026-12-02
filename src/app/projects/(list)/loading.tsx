import { Container } from '@/components/layout/container'
import { ProjectCardSkeleton } from '@/components/project/project-card-skeleton'
import { Skeleton } from '@/components/ui/skeleton'

/**
 * 프로젝트 목록 로딩 상태
 * 실제 화면(제목·필터 바·건수·카드 그리드)과 같은 배치로 그려 레이아웃 이동을 줄인다.
 */
export default function ProjectsLoading() {
  return (
    <Container className="py-12">
      <div role="status" aria-live="polite">
        <span className="sr-only">프로젝트 목록을 불러오는 중입니다</span>
        <div aria-hidden="true">
          <Skeleton className="h-9 w-40" />
          <Skeleton className="mt-3 h-5 w-72 max-w-full" />
          <Skeleton className="mt-8 h-64 w-full rounded-xl" />
          <Skeleton className="mt-6 mb-4 h-5 w-32" />
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, index) => (
              <li key={index}>
                <ProjectCardSkeleton />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Container>
  )
}
