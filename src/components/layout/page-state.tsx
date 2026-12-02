import { Container } from '@/components/layout/container'
import { cn } from '@/lib/utils'

interface PageStateProps {
  /** 제목 위에 보여 줄 아이콘 (장식용이므로 스크린 리더에서 숨긴다) */
  icon?: React.ReactNode
  /** 큰 장식 문구 (예: 404, 스크린 리더에서 숨긴다) */
  code?: string
  /** 페이지 제목 (h1) */
  title: string
  /** 보조 설명 */
  description?: string
  /** 하단 동작 (버튼·링크) */
  actions?: React.ReactNode
  /** 에러는 즉시 알려야 하므로 alert, 그 외에는 지정하지 않는다 */
  role?: 'alert'
  className?: string
}

/**
 * 에러·404 같은 전체 화면 상태 안내 (가운데 정렬 단일 열)
 * 레이아웃의 `main` 안에서 쓰므로 자체 `main`을 만들지 않는다.
 * @param title - 제목 (h1)
 * @param description - 보조 설명
 * @param actions - 하단 동작
 */
export function PageState({
  icon,
  code,
  title,
  description,
  actions,
  role,
  className,
}: PageStateProps) {
  return (
    <Container size="sm" className={cn('py-20 sm:py-28', className)}>
      <div role={role} className="flex flex-col items-center text-center">
        {icon && <div aria-hidden="true">{icon}</div>}
        {code && (
          <p
            aria-hidden="true"
            className="text-muted-foreground/60 mt-2 text-7xl font-bold sm:text-8xl"
          >
            {code}
          </p>
        )}
        <h1 className="mt-4 text-2xl font-bold break-keep sm:text-3xl">
          {title}
        </h1>
        {description && (
          <p className="text-muted-foreground mt-3 break-keep">{description}</p>
        )}
        {actions && (
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {actions}
          </div>
        )}
      </div>
    </Container>
  )
}
