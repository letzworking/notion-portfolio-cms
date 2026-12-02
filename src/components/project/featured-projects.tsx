import Link from 'next/link'
import { ProjectGrid } from '@/components/project/project-grid'
import { FEATURED_PROJECT_LIMIT } from '@/lib/constants'
import { getFeaturedProjects } from '@/lib/services/project.service'
import { isNextControlError } from '@/lib/utils/next-errors'
import type { Project } from '@/types/project'

/**
 * 홈 대표 프로젝트 섹션 (서버 컴포넌트)
 *
 * 노션 조회가 실패해도 홈 전체를 에러 화면으로 바꾸지 않고, 이 섹션만 안내 문구로 대체한다
 * (히어로·연락 링크는 그대로 보인다). 홈은 정적(ISR)이라 Suspense 스켈레톤이 필요 없고,
 * Suspense를 쓰면 정적 HTML에 내용이 숨겨진 채 들어가므로 서버에서 오류를 직접 처리한다.
 * 오류 원인은 서비스 계층이 이미 로그로 남긴다.
 */
export async function FeaturedProjects() {
  let featured: Project[]

  try {
    featured = await getFeaturedProjects(FEATURED_PROJECT_LIMIT)
  } catch (error) {
    if (isNextControlError(error)) throw error
    return (
      <section aria-labelledby="featured-heading">
        <h2 id="featured-heading" className="mb-6 text-2xl font-semibold">
          대표 프로젝트
        </h2>
        <div
          role="alert"
          className="border-border bg-card flex flex-col items-center gap-4 rounded-xl border px-6 py-12 text-center"
        >
          <p className="text-muted-foreground">
            대표 프로젝트를 불러오지 못했습니다. 잠시 후 다시 방문해 주세요.
          </p>
          <Link
            href="/projects"
            className="focus-visible:ring-ring -my-2 rounded-sm py-2 text-sm font-medium underline underline-offset-4 outline-none focus-visible:ring-2"
          >
            프로젝트 목록 보기
          </Link>
        </div>
      </section>
    )
  }

  return (
    <section aria-labelledby="featured-heading">
      <div className="mb-6 flex items-end justify-between gap-4">
        <h2 id="featured-heading" className="text-2xl font-semibold">
          대표 프로젝트
        </h2>
        {featured.length > 0 && (
          <Link
            href="/projects"
            className="focus-visible:ring-ring -my-2 rounded-sm py-2 text-sm font-medium underline underline-offset-4 outline-none focus-visible:ring-2"
          >
            프로젝트 전체 보기
          </Link>
        )}
      </div>
      <ProjectGrid
        projects={featured}
        emptyTitle="아직 공개된 프로젝트가 없습니다"
        emptyDescription="곧 새로운 프로젝트를 소개할게요."
      />
    </section>
  )
}
