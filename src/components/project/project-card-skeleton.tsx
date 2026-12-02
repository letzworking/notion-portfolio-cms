import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

/**
 * 프로젝트 카드 로딩 스켈레톤 (ProjectCard와 같은 레이아웃)
 * 스크린 리더에는 숨기고, 상위 영역에서 로딩 상태를 안내한다.
 */
export function ProjectCardSkeleton() {
  return (
    <Card className="h-full gap-0 overflow-hidden py-0" aria-hidden="true">
      <Skeleton className="aspect-video w-full rounded-none" />
      <div className="flex flex-col gap-3 p-5">
        <div className="flex items-center justify-between">
          <Skeleton className="h-5 w-14" />
          <Skeleton className="h-4 w-20" />
        </div>
        <Skeleton className="h-6 w-4/5" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
        <div className="flex gap-1.5 pt-1">
          <Skeleton className="h-5 w-16" />
          <Skeleton className="h-5 w-12" />
        </div>
      </div>
    </Card>
  )
}
