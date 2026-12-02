import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import type { ProjectStatus } from '@/types/project'

/** 진행 상태별 색상 클래스 (globals.css의 --status-* 토큰 사용) */
const STATUS_STYLES: Record<ProjectStatus, string> = {
  진행중:
    'border-status-in-progress/40 bg-status-in-progress/12 text-status-in-progress',
  완료: 'border-status-done/40 bg-status-done/12 text-status-done',
  운영중:
    'border-status-operating/40 bg-status-operating/12 text-status-operating',
  검토중:
    'border-status-reviewing/40 bg-status-reviewing/12 text-status-reviewing',
  보류: 'border-status-on-hold/40 bg-status-on-hold/12 text-status-on-hold',
  중단: 'border-status-stopped/40 bg-status-stopped/12 text-status-stopped',
}

interface StatusBadgeProps {
  status: ProjectStatus
  className?: string
}

/**
 * 프로젝트 진행 상태 배지
 * @param status - 진행 상태
 */
export function StatusBadge({ status, className }: StatusBadgeProps) {
  return (
    <Badge variant="outline" className={cn(STATUS_STYLES[status], className)}>
      {status}
    </Badge>
  )
}
