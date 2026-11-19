import Link from 'next/link'
import { Button } from '@/components/ui/button'

/**
 * 홈 (플레이스홀더) - F005: 히어로 + 대표 프로젝트 + 목록 CTA
 * Phase 2에서 실제 데이터로 교체 예정
 */
export default function Home() {
  return (
    <div className="container mx-auto px-4 py-16">
      <section className="mx-auto max-w-3xl text-center">
        <h1 className="text-4xl font-bold">AI 프로젝트 포트폴리오</h1>
        <p className="text-muted-foreground mt-4">
          노션에서 관리하는 AI 프로젝트를 소개합니다.
        </p>
        <Button asChild size="lg" className="mt-8">
          <Link href="/projects">프로젝트 보기</Link>
        </Button>
      </section>

      <section className="mt-16" aria-labelledby="featured-heading">
        <h2 id="featured-heading" className="text-2xl font-semibold">
          대표 프로젝트
        </h2>
        <p className="text-muted-foreground mt-2 text-sm">
          대표 프로젝트가 여기에 표시됩니다.
        </p>
      </section>
    </div>
  )
}
