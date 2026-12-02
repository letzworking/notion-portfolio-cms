import Link from 'next/link'
import { NavLink } from '@/components/layout/nav-link'
import { ThemeToggle } from '@/components/theme-toggle'

/** 공용 헤더: 사이트명, 홈·프로젝트 네비게이션(활성 표시), 다크모드 토글 */
export function Header() {
  return (
    <header className="border-b">
      <div className="container mx-auto flex h-14 items-center justify-between px-4">
        <Link
          href="/"
          className="focus-visible:ring-ring -mx-1 rounded-sm px-1 py-2 font-semibold outline-none focus-visible:ring-2"
        >
          AI 프로젝트 포트폴리오
        </Link>
        <nav aria-label="주 메뉴" className="flex items-center gap-2">
          <NavLink href="/">홈</NavLink>
          <NavLink href="/projects">프로젝트</NavLink>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  )
}
