import { cn } from '@/lib/utils'
import { isSafeHref } from '@/lib/utils/safe-url'
import type { RichText, RichTextSegment } from '@/types/block'

/**
 * 조각 하나를 주석(코드·굵게·기울임·링크)에 맞춰 감싼다
 * 바깥쪽부터 링크 > 굵게 > 기울임 > 코드 순서로 중첩한다.
 */
function renderSegment(segment: RichTextSegment, key: number) {
  let node: React.ReactNode = segment.text

  if (segment.code) {
    node = (
      <code className="bg-muted text-foreground rounded px-1.5 py-0.5 font-mono text-[0.9em]">
        {node}
      </code>
    )
  }
  if (segment.italic) node = <em>{node}</em>
  if (segment.bold) node = <strong className="font-bold">{node}</strong>

  if (isSafeHref(segment.href)) {
    node = (
      <a
        href={segment.href}
        target="_blank"
        rel="noopener noreferrer"
        className="decoration-primary focus-visible:ring-ring rounded-sm font-medium underline underline-offset-4 outline-none hover:decoration-2 focus-visible:ring-2"
      >
        {node}
        <span className="sr-only">(새 탭에서 열림)</span>
      </a>
    )
  }

  return <span key={key}>{node}</span>
}

interface RichTextViewProps {
  text: RichText
  className?: string
}

/**
 * 리치 텍스트 렌더링 (줄바꿈 보존)
 * @param text - 리치 텍스트 조각 배열
 */
export function RichTextView({ text, className }: RichTextViewProps) {
  return (
    <span className={cn('break-words whitespace-pre-wrap', className)}>
      {text.map(renderSegment)}
    </span>
  )
}
