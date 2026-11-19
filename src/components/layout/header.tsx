import Link from 'next/link'
import { ThemeToggle } from '@/components/theme-toggle'

/** 공용 헤더: 사이트명, 프로젝트 목록 링크, 다크모드 토글 */
export function Header() {
  return (
    <header className="border-b">
      <div className="container mx-auto flex h-14 items-center justify-between px-4">
        <Link href="/" className="font-semibold">
          AI 프로젝트 포트폴리오
        </Link>
        <nav className="flex items-center gap-4">
          <Link
            href="/projects"
            className="text-muted-foreground hover:text-foreground text-sm"
          >
            프로젝트
          </Link>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  )
}
