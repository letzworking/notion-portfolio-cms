import { Badge } from '@/components/ui/badge'

interface TechStackBadgeProps {
  name: string
}

/**
 * 기술 스택 배지
 * @param name - 기술 스택 이름
 */
export function TechStackBadge({ name }: TechStackBadgeProps) {
  return <Badge variant="secondary">{name}</Badge>
}
