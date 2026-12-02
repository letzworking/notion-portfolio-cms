import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ExternalLink, ImageOff } from 'lucide-react'
import { FallbackImage } from '@/components/common/fallback-image'
import { Container } from '@/components/layout/container'
import {
  hasRenderableBlocks,
  NotionBlocks,
} from '@/components/notion/notion-blocks'
import { LanguageBadge } from '@/components/project/language-badge'
import { ProjectPager } from '@/components/project/project-pager'
import { StatusBadge } from '@/components/project/status-badge'
import { TechStackBadge } from '@/components/project/tech-stack-badge'
import { Button } from '@/components/ui/button'
import { formatDate } from '@/lib/format'
import { isOptimizedImageUrl } from '@/lib/image-hosts'
import {
  getAdjacentProjects,
  getProjectBlocks,
  getProjectById,
  getProjects,
} from '@/lib/services/project.service'
import { SITE_CONFIG } from '@/lib/site-config'
import { isNextControlError } from '@/lib/utils/next-errors'
import {
  buildDescription,
  buildPageMetadata,
  pickOgImageUrl,
} from '@/lib/utils/seo'
import { isSafeHref } from '@/lib/utils/safe-url'
import type { AdjacentProjects } from '@/lib/utils/adjacent'
import type { Block } from '@/types/block'

interface ProjectDetailPageProps {
  params: Promise<{ id: string }>
}

/**
 * ISR 재검증 주기(초): 정적 리터럴만 허용되므로 `REVALIDATE_SECONDS`를 import할 수 없다.
 * 값을 바꿀 때는 `src/lib/constants.ts`의 `REVALIDATE_SECONDS`와 함께 수정한다.
 */
export const revalidate = 300

/**
 * 공개 프로젝트를 빌드 시점에 미리 생성한다 (이후는 ISR로 갱신)
 * 노션 조회가 실패해도 빌드가 깨지지 않도록 빈 목록을 반환하고, 그 경우 첫 요청 때 생성된다.
 * 목록에 없는 id는 `notFound()`로 404가 된다.
 */
export async function generateStaticParams() {
  try {
    const projects = await getProjects()
    return projects.map(project => ({ id: project.id }))
  } catch {
    return []
  }
}

/**
 * 상세 메타데이터 (공개 허용 필드: 제목·요약·핵심 성과·수정일만 사용)
 * 비공개·미존재 id는 프로젝트 정보 없이 noindex만 반환한다 (페이지 본문은 notFound()로 404).
 * 대표 이미지는 만료되지 않는 외부 URL일 때만 OG 이미지로 쓰고, 그 외에는 기본 OG 이미지(파일 규칙)가 적용된다.
 */
export async function generateMetadata({
  params,
}: ProjectDetailPageProps): Promise<Metadata> {
  const { id } = await params
  let project
  try {
    project = await getProjectById(id)
  } catch {
    // 노션 조회 실패 시 페이지 본문과 같은 오류 경로에 맡기고 메타는 기본값을 쓴다
    return {}
  }
  if (!project) {
    return { title: '프로젝트를 찾을 수 없습니다', robots: { index: false } }
  }

  const ogImageUrl = pickOgImageUrl(project.coverImageUrl)
  return buildPageMetadata({
    title: project.title,
    description: buildDescription(project, SITE_CONFIG.siteDescription),
    path: `/projects/${encodeURIComponent(project.id)}`,
    siteName: SITE_CONFIG.siteName,
    type: 'article',
    modifiedTime: project.updatedAt,
    image: ogImageUrl
      ? { url: ogImageUrl, alt: `${project.title} 대표 이미지` }
      : undefined,
  })
}

/**
 * 프로젝트 상세 - F004
 * 비공개·미존재 id는 404. 이 라우트에는 loading.tsx를 두지 않는다: loading.tsx가 있으면
 * 스트리밍이 먼저 시작되어 notFound()가 HTTP 200으로 응답된다. 대신 프로젝트 존재 여부를
 * 먼저 확인(404 상태 코드 유지)한다. 본문 조회가 실패해도 상단 정보는 유지하고 본문 영역에만 안내한다.
 * 본문에 Suspense를 쓰지 않는 이유: 정적 페이지에서는 스트리밍 경계의 내용이 `hidden` 상태로 HTML에
 * 들어가 JS가 없는 크롤러에게 본문이 숨겨지고, 스켈레톤과 실제 영역의 id가 중복되기 때문이다.
 */
export default async function ProjectDetailPage({
  params,
}: ProjectDetailPageProps) {
  const { id } = await params
  const project = await getProjectById(id)
  if (!project) notFound()

  const links = project.links.filter(link => isSafeHref(link.url))

  return (
    <Container size="md" className="py-10">
      <Button asChild variant="ghost" size="sm" className="-ml-3">
        <Link href="/projects">
          <ArrowLeft aria-hidden="true" />
          프로젝트 목록
        </Link>
      </Button>

      <article className="mt-6">
        <header className="space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={project.status} />
            <p className="text-muted-foreground text-sm">
              최근 수정일{' '}
              <time dateTime={project.updatedAt}>
                {formatDate(project.updatedAt)}
              </time>
            </p>
          </div>

          <h1 className="text-3xl leading-tight font-bold break-words break-keep sm:text-4xl">
            {project.title}
          </h1>

          {project.summary && (
            <p className="text-muted-foreground text-lg leading-relaxed break-words break-keep">
              {project.summary}
            </p>
          )}

          {(project.languages.length > 0 || project.techStack.length > 0) && (
            <div className="space-y-2">
              {project.languages.length > 0 && (
                <ul className="flex flex-wrap gap-1.5" aria-label="개발언어">
                  {project.languages.map(language => (
                    <li key={language}>
                      <LanguageBadge language={language} />
                    </li>
                  ))}
                </ul>
              )}
              {project.techStack.length > 0 && (
                <ul className="flex flex-wrap gap-1.5" aria-label="기술 스택">
                  {project.techStack.map(tech => (
                    <li key={tech}>
                      <TechStackBadge name={tech} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {project.highlight && (
            <div className="bg-muted rounded-lg border p-4">
              <p className="text-muted-foreground text-sm">핵심 성과</p>
              <p className="mt-1 font-medium break-words">
                {project.highlight}
              </p>
            </div>
          )}

          {links.length > 0 && (
            <ul className="flex flex-wrap gap-3" aria-label="외부 링크">
              {links.map(link => (
                <li key={link.url}>
                  <Button asChild variant="outline">
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {link.label}
                      <ExternalLink aria-hidden="true" />
                      <span className="sr-only">(새 탭에서 열림)</span>
                    </a>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </header>

        {project.coverImageUrl && (
          <div className="relative mt-8 aspect-video overflow-hidden rounded-xl border">
            <FallbackImage
              src={project.coverImageUrl}
              alt={`${project.title} 대표 이미지`}
              fill
              priority
              sizes="(min-width: 768px) 768px, 100vw"
              unoptimized={!isOptimizedImageUrl(project.coverImageUrl)}
              className="object-cover"
              fallback={
                <div
                  role="img"
                  aria-label={`${project.title} 대표 이미지 (불러오지 못했습니다)`}
                  className="bg-muted text-muted-foreground flex h-full w-full items-center justify-center"
                >
                  <ImageOff className="size-10" aria-hidden="true" />
                </div>
              }
            />
          </div>
        )}

        <div className="mt-10">
          <ProjectBody id={id} />
        </div>
      </article>

      <ProjectPagerSection id={id} />
    </Container>
  )
}

/**
 * 상세 본문
 * 본문의 제목은 페이지 h1(프로젝트명) 아래로 오도록 한 단계 낮춘다.
 * 조회에 실패하면 페이지 전체를 에러 화면으로 바꾸지 않고 이 영역만 안내한다 (원인은 서비스가 로그로 남김).
 */
async function ProjectBody({ id }: { id: string }) {
  let blocks: Block[]
  try {
    blocks = await getProjectBlocks(id)
  } catch (error) {
    if (isNextControlError(error)) throw error
    return (
      <p role="alert" className="text-muted-foreground">
        본문을 불러오지 못했습니다. 잠시 후 다시 방문해 주세요.
      </p>
    )
  }

  if (!hasRenderableBlocks(blocks)) {
    return <p className="text-muted-foreground">상세 내용이 아직 없습니다.</p>
  }
  return <NotionBlocks blocks={blocks} headingOffset={1} />
}

/**
 * 이전/다음 이동 섹션
 * 계산에 실패해도 페이지 나머지는 유지하고 이 섹션만 숨긴다 (원인은 서버 로그에 남는다).
 * `notFound()` 등 Next 제어 오류는 삼키지 않고 다시 던진다.
 */
async function ProjectPagerSection({ id }: { id: string }) {
  let adjacent: AdjacentProjects
  try {
    adjacent = await getAdjacentProjects(id)
  } catch (error) {
    if (isNextControlError(error)) throw error
    return null
  }
  return <ProjectPager adjacent={adjacent} />
}
