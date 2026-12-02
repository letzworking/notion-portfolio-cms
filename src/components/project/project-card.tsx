import Link from 'next/link'
import { ImageOff } from 'lucide-react'
import { FallbackImage } from '@/components/common/fallback-image'
import { LanguageBadge } from '@/components/project/language-badge'
import { StatusBadge } from '@/components/project/status-badge'
import { TechStackBadge } from '@/components/project/tech-stack-badge'
import { Card } from '@/components/ui/card'
import { formatDate } from '@/lib/format'
import { isOptimizedImageUrl } from '@/lib/image-hosts'
import type { Project } from '@/types/project'

/** 이미지가 없거나 불러오지 못했을 때의 자리표시 */
function NoImage() {
  return (
    <div
      className="text-muted-foreground flex h-full w-full items-center justify-center"
      aria-hidden="true"
    >
      <ImageOff className="h-10 w-10" />
    </div>
  )
}

/** 카드에 표시할 배지 최대 개수 (초과분은 +N으로 요약) */
const MAX_VISIBLE_BADGES = 3

interface ProjectCardProps {
  project: Project
  /** 카드 제목의 제목 수준 (페이지 구조에 맞게 선택, 기본 h3) */
  headingLevel?: 2 | 3
  /** 첫 화면에 보이는 카드의 이미지 우선 로딩 */
  priority?: boolean
}

/**
 * 프로젝트 카드 (카드 전체가 상세 페이지 링크)
 * @param project - 표시할 프로젝트
 * @param headingLevel - 제목 수준 (2 또는 3)
 * @param priority - 이미지 우선 로딩 여부
 */
export function ProjectCard({
  project,
  headingLevel = 3,
  priority = false,
}: ProjectCardProps) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3'
  const titleId = `project-${project.id}-title`
  const hiddenTech = Math.max(0, project.techStack.length - MAX_VISIBLE_BADGES)
  const hiddenLangs = Math.max(0, project.languages.length - MAX_VISIBLE_BADGES)

  return (
    <Link
      href={`/projects/${project.id}`}
      aria-labelledby={titleId}
      className="group focus-visible:ring-ring block h-full rounded-xl outline-none focus-visible:ring-[3px]"
    >
      <Card className="group-hover:border-ring h-full gap-0 overflow-hidden py-0 transition-shadow group-hover:shadow-md">
        <div className="bg-muted relative aspect-video w-full overflow-hidden">
          {project.coverImageUrl ? (
            <FallbackImage
              src={project.coverImageUrl}
              alt={`${project.title} 대표 이미지`}
              fill
              sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
              priority={priority}
              unoptimized={!isOptimizedImageUrl(project.coverImageUrl)}
              className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              fallback={<NoImage />}
            />
          ) : (
            <NoImage />
          )}
        </div>

        <div className="flex flex-1 flex-col gap-3 p-5">
          <div className="flex items-center justify-between gap-2">
            <StatusBadge status={project.status} />
            <time
              dateTime={project.updatedAt}
              className="text-muted-foreground text-xs"
            >
              {formatDate(project.updatedAt, 'short')}
            </time>
          </div>

          <Heading
            id={titleId}
            className="line-clamp-2 text-lg leading-snug font-semibold break-words"
          >
            {project.title}
          </Heading>

          {project.summary ? (
            <p className="text-muted-foreground line-clamp-2 text-sm break-words">
              {project.summary}
            </p>
          ) : (
            <p className="text-muted-foreground text-sm italic">
              요약이 없습니다.
            </p>
          )}

          <div className="mt-auto flex flex-col gap-2 pt-1">
            {project.languages.length > 0 && (
              <ul className="flex flex-wrap gap-1.5" aria-label="개발언어">
                {project.languages.slice(0, MAX_VISIBLE_BADGES).map(lang => (
                  <li key={lang}>
                    <LanguageBadge language={lang} />
                  </li>
                ))}
                {hiddenLangs > 0 && (
                  <li className="text-muted-foreground self-center text-xs">
                    +{hiddenLangs}
                  </li>
                )}
              </ul>
            )}
            {project.techStack.length > 0 && (
              <ul className="flex flex-wrap gap-1.5" aria-label="기술 스택">
                {project.techStack.slice(0, MAX_VISIBLE_BADGES).map(tech => (
                  <li key={tech}>
                    <TechStackBadge name={tech} />
                  </li>
                ))}
                {hiddenTech > 0 && (
                  <li className="text-muted-foreground self-center text-xs">
                    +{hiddenTech}
                  </li>
                )}
              </ul>
            )}
          </div>
        </div>
      </Card>
    </Link>
  )
}
