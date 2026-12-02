import { EmptyState } from '@/components/project/empty-state'
import { ProjectCard } from '@/components/project/project-card'
import type { Project } from '@/types/project'

interface ProjectGridProps {
  projects: Project[]
  /** 카드 제목의 제목 수준 (기본 h3) */
  headingLevel?: 2 | 3
  /** 결과가 없을 때 안내 제목 */
  emptyTitle?: string
  /** 결과가 없을 때 안내 설명 */
  emptyDescription?: string
  /** 결과가 없을 때 하단 동작 (예: 필터 초기화) */
  emptyAction?: React.ReactNode
}

/**
 * 프로젝트 카드 그리드 (모바일 1열 / 태블릿 2열 / 데스크톱 3열)
 * @param projects - 표시할 프로젝트 목록
 */
export function ProjectGrid({
  projects,
  headingLevel = 3,
  emptyTitle = '표시할 프로젝트가 없습니다',
  emptyDescription,
  emptyAction,
}: ProjectGridProps) {
  if (projects.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    )
  }

  return (
    <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {projects.map((project, index) => (
        <li key={project.id} className="min-w-0">
          <ProjectCard
            project={project}
            headingLevel={headingLevel}
            priority={index < 3}
          />
        </li>
      ))}
    </ul>
  )
}
