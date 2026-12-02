import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, ExternalLink, Mail } from 'lucide-react'
import { FeaturedProjects } from '@/components/project/featured-projects'
import { Button } from '@/components/ui/button'
import { Container } from '@/components/layout/container'
import { SITE_CONFIG } from '@/lib/site-config'
import { buildPageMetadata } from '@/lib/utils/seo'

/**
 * ISR 재검증 주기(초)
 * 라우트 세그먼트 설정은 정적 리터럴만 허용되어 `REVALIDATE_SECONDS`를 import할 수 없다.
 * 값을 바꿀 때는 `src/lib/constants.ts`의 `REVALIDATE_SECONDS`와 함께 수정한다.
 */
export const revalidate = 300

/** 홈 메타데이터: 제목은 루트 기본값(사이트 이름), canonical은 `/` */
export const metadata: Metadata = buildPageMetadata({
  title: SITE_CONFIG.siteName,
  description: SITE_CONFIG.siteDescription,
  path: '/',
  siteName: SITE_CONFIG.siteName,
})

/**
 * 홈 - F005: 히어로(소유자 소개) + 대표 프로젝트 + 목록 CTA
 * 대표 프로젝트 섹션은 조회 실패를 스스로 처리하므로, 노션 장애에도 히어로는 그대로 보인다.
 */
export default function Home() {
  const { owner } = SITE_CONFIG

  return (
    <Container className="py-12 sm:py-16">
      <section
        aria-labelledby="hero-heading"
        className="mx-auto max-w-3xl text-center"
      >
        <p className="text-muted-foreground text-sm font-medium">
          {owner.role}
        </p>
        <h1 id="hero-heading" className="mt-2 text-4xl font-bold sm:text-5xl">
          {owner.name}
        </h1>
        <p className="text-muted-foreground mt-4 text-lg leading-relaxed">
          {owner.intro}
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild size="lg">
            <Link href="/projects">
              프로젝트 보기
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <a href={owner.githubUrl} target="_blank" rel="noopener noreferrer">
              GitHub
              <ExternalLink aria-hidden="true" />
              <span className="sr-only">(새 탭에서 열림)</span>
            </a>
          </Button>
          <Button asChild size="lg" variant="outline">
            <a href={`mailto:${owner.email}`}>
              <Mail aria-hidden="true" />
              이메일
            </a>
          </Button>
        </div>
      </section>

      <div className="mt-16 sm:mt-20">
        <FeaturedProjects />
      </div>
    </Container>
  )
}
