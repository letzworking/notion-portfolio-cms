import Link from 'next/link'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import type { AdjacentProjects } from '@/lib/utils/adjacent'
import type { Project } from '@/types/project'

interface PagerItemProps {
  direction: 'previous' | 'next'
  project: Project | null
}

/** 이전/다음 항목 하나 (대상이 없으면 링크가 아닌 비활성 표시) */
function PagerItem({ direction, project }: PagerItemProps) {
  const isPrevious = direction === 'previous'
  const label = isPrevious ? '이전 프로젝트' : '다음 프로젝트'
  const Icon = isPrevious ? ArrowLeft : ArrowRight
  const align = isPrevious ? 'items-start text-left' : 'items-end text-right'
  const base = `flex min-w-0 flex-col gap-1 rounded-xl border p-4 ${align}`

  if (!project) {
    return (
      <span
        aria-disabled="true"
        className={`${base} text-muted-foreground bg-muted/40 border-dashed`}
      >
        <span className="text-xs font-medium">{label}</span>
        <span className="text-sm">없음</span>
      </span>
    )
  }

  return (
    <Link
      href={`/projects/${project.id}`}
      rel={isPrevious ? 'prev' : 'next'}
      className={`${base} hover:border-ring hover:bg-accent focus-visible:ring-ring transition-colors outline-none focus-visible:ring-[3px]`}
    >
      <span className="text-muted-foreground inline-flex items-center gap-1 text-xs font-medium">
        {isPrevious && <Icon className="size-3.5" aria-hidden="true" />}
        {label}
        {!isPrevious && <Icon className="size-3.5" aria-hidden="true" />}
      </span>
      <span className="w-full truncate font-medium">{project.title}</span>
    </Link>
  )
}

interface ProjectPagerProps {
  adjacent: AdjacentProjects
}

/**
 * 상세 하단 이전/다음 이동
 * 목록 기본 정렬(최근 수정일 내림차순)에서 이전 = 바로 앞(더 최근), 다음 = 바로 뒤(더 오래된) 항목이다.
 * 링크 이름에 대상 제목이 포함된다 (예: "이전 프로젝트 실록").
 * 모바일 1열, 데스크톱 2열.
 */
export function ProjectPager({ adjacent }: ProjectPagerProps) {
  return (
    <nav aria-label="프로젝트 이동" className="mt-12">
      <div className="grid gap-3 sm:grid-cols-2">
        <PagerItem direction="previous" project={adjacent.previous} />
        <PagerItem direction="next" project={adjacent.next} />
      </div>
    </nav>
  )
}
