import { SearchX } from 'lucide-react'
import { cn } from '@/lib/utils'

interface EmptyStateProps {
  title: string
  description?: string
  /** 안내 하단에 둘 동작(예: 필터 초기화 버튼) */
  action?: React.ReactNode
  className?: string
}

/**
 * 결과 없음 안내
 * @param title - 제목
 * @param description - 보조 설명
 * @param action - 하단 동작 요소
 */
export function EmptyState({
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      role="status"
      className={cn(
        'text-muted-foreground flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-16 text-center',
        className
      )}
    >
      <SearchX className="mb-4 h-10 w-10" aria-hidden="true" />
      <p className="text-foreground text-lg font-semibold">{title}</p>
      {description && <p className="mt-2 text-sm">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}
