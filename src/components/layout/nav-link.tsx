'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'

interface NavLinkProps {
  href: string
  children: React.ReactNode
}

/**
 * 헤더 네비게이션 링크 (현재 경로 활성 상태 표시)
 * 경로가 href와 같거나 하위 경로이면 활성으로 처리한다.
 * @param href - 이동할 경로
 */
export function NavLink({ href, children }: NavLinkProps) {
  const pathname = usePathname()
  const isActive = href === '/' ? pathname === '/' : pathname.startsWith(href)

  return (
    <Link
      href={href}
      aria-current={isActive ? 'page' : undefined}
      className={cn(
        'hover:text-foreground focus-visible:ring-ring inline-flex min-h-9 items-center rounded-sm px-2 text-sm transition-colors outline-none focus-visible:ring-2',
        isActive ? 'text-foreground font-medium' : 'text-muted-foreground'
      )}
    >
      {children}
    </Link>
  )
}
