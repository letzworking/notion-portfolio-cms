import type { CodeBlock as CodeBlockModel } from '@/types/block'

interface CodeBlockProps {
  block: CodeBlockModel
}

/**
 * 코드 블록 (긴 줄은 가로 스크롤)
 * @param block - 코드 블록 모델
 */
export function CodeBlockView({ block }: CodeBlockProps) {
  return (
    <figure className="bg-muted overflow-hidden rounded-lg border">
      {block.language && (
        <figcaption className="text-muted-foreground border-b px-4 py-1.5 font-mono text-xs">
          {block.language}
        </figcaption>
      )}
      {/* 키보드 사용자가 가로 스크롤할 수 있도록 포커스 가능하게 둔다 */}
      <pre
        tabIndex={0}
        className="focus-visible:ring-ring max-w-full overflow-x-auto p-4 text-sm leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-inset"
      >
        <code className="font-mono">{block.code}</code>
      </pre>
    </figure>
  )
}
