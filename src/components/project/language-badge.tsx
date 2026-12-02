import { Badge } from '@/components/ui/badge'

interface LanguageBadgeProps {
  language: string
}

/**
 * 개발언어 배지
 * @param language - 개발언어 이름
 */
export function LanguageBadge({ language }: LanguageBadgeProps) {
  return <Badge variant="outline">{language}</Badge>
}
