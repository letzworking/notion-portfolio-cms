import type { Metadata } from 'next'
import { Suspense } from 'react'
import Link from 'next/link'
import { Container } from '@/components/layout/container'
import { FilterBar } from '@/components/project/filter-bar'
import { ProjectGrid } from '@/components/project/project-grid'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  extractLanguageOptions,
  filterProjects,
  hasActiveFilters,
  parseFilterParams,
  sortProjects,
  type RawSearchParams,
} from '@/lib/filters'
import { getProjects } from '@/lib/services/project.service'
import { SITE_CONFIG } from '@/lib/site-config'
import { buildPageMetadata } from '@/lib/utils/seo'

/** 목록 메타데이터: 필터 쿼리가 붙어도 canonical은 `/projects`로 고정해 중복 색인을 막는다 */
export const metadata: Metadata = buildPageMetadata({
  title: '프로젝트',
  description:
    '진행 상태와 개발언어, 키워드로 AI 프로젝트를 찾아보세요. 노션에서 관리하는 공개 프로젝트 목록입니다.',
  path: '/projects',
  siteName: SITE_CONFIG.siteName,
})

interface ProjectsPageProps {
  searchParams: Promise<RawSearchParams>
}

/**
 * 프로젝트 목록 - F002, F003
 * URL 쿼리(`?status=&lang=&q=`)로 필터링한다. 데이터 조회는 캐시되므로 필터링만 요청마다 수행한다.
 */
export default async function ProjectsPage({
  searchParams,
}: ProjectsPageProps) {
  // `searchParams`를 노션 조회보다 먼저 읽어 이 페이지를 동적 렌더링으로 확정한다.
  // 순서가 바뀌면 빌드 시점에 노션을 먼저 호출해, 노션 장애 중에는 빌드(배포)가 실패한다.
  // (상세 `generateStaticParams`·사이트맵과 같이 노션 장애가 빌드를 막지 않게 하려는 의도)
  const rawParams = await searchParams
  const projects = await getProjects()
  // 선택지는 필터 적용 전 전체 공개 프로젝트에서 추출하고, URL의 lang 검증도 같은 목록을 쓴다
  const languageOptions = extractLanguageOptions(projects)
  const filters = parseFilterParams(rawParams, languageOptions)
  const results = sortProjects(filterProjects(projects, filters))
  const filtered = hasActiveFilters(filters)

  return (
    <Container className="py-12">
      <h1 className="text-3xl font-bold">프로젝트</h1>
      <p className="text-muted-foreground mt-2">
        진행 상태와 개발언어, 키워드로 프로젝트를 찾아보세요.
      </p>

      <div className="mt-8">
        {/* FilterBar는 useSearchParams를 쓰므로 Suspense로 감싼다 */}
        <Suspense fallback={<Skeleton className="h-64 w-full rounded-xl" />}>
          <FilterBar languageOptions={languageOptions} />
        </Suspense>
      </div>

      <p aria-live="polite" className="text-muted-foreground mt-6 mb-4 text-sm">
        {filtered
          ? `조건에 맞는 프로젝트 ${results.length}건`
          : `전체 프로젝트 ${results.length}건`}
      </p>

      <ProjectGrid
        projects={results}
        headingLevel={2}
        emptyTitle={
          filtered
            ? '조건에 맞는 프로젝트가 없습니다'
            : '아직 공개된 프로젝트가 없습니다'
        }
        emptyDescription={
          filtered ? '필터를 바꾸거나 초기화해 보세요.' : undefined
        }
        emptyAction={
          filtered ? (
            <Button asChild variant="outline">
              <Link href="/projects">필터 초기화</Link>
            </Button>
          ) : undefined
        }
      />
    </Container>
  )
}
