import { CodeBlockView } from '@/components/notion/code-block'
import { ImageBlockView } from '@/components/notion/image-block'
import { RichTextView } from '@/components/notion/rich-text'
import { TableBlockView } from '@/components/notion/table-block'
import { cn } from '@/lib/utils'
import type { Block, HeadingBlock, ListBlock } from '@/types/block'

/** 중첩 렌더링 최대 깊이 (비정상적으로 깊은 데이터 방어) */
const MAX_DEPTH = 8

const HEADING_TAGS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const

/** 노션 제목 수준별 시각 스타일 (실제 태그와 무관하게 원래 수준 기준) */
const HEADING_STYLES: Record<HeadingBlock['level'], string> = {
  1: 'mt-10 text-3xl font-bold',
  2: 'mt-8 text-2xl font-semibold',
  3: 'mt-6 text-xl font-semibold',
}

/** 목록 중첩 단계별 기호 (1단 → 2단 → 3단, 이후 반복) */
const LIST_STYLES = {
  unordered: ['list-disc', 'list-[circle]', 'list-[square]'],
  ordered: ['list-decimal', 'list-[lower-alpha]', 'list-[lower-roman]'],
} as const

/**
 * 화면에 그릴 블록이 하나라도 있는지 확인 (미지원 블록·빈 문단만 있으면 false)
 * 페이지에서 "본문 없음" 안내를 보여줄지 판단할 때 사용한다.
 * @param blocks - 내부 블록 모델 배열
 */
export function hasRenderableBlocks(blocks: Block[]): boolean {
  return blocks.some(isRenderableBlock)
}

interface NotionBlocksProps {
  blocks: Block[]
  /**
   * 제목 태그 수준 오프셋 (기본 0: 노션 H1→h1)
   * 페이지에 이미 h1(프로젝트명)이 있으면 1로 지정해 H1→h2, H2→h3, H3→h4로 렌더링한다.
   * 이때 본문에서 가장 높은 제목 수준이 H2 이하(예: 노션 H2부터 시작)여도 h1 바로 아래 h2부터
   * 시작하도록 단계를 당겨 제목 단계 건너뜀을 막는다 (시각 스타일은 원래 노션 수준 기준).
   */
  headingOffset?: number
}

/**
 * 노션 본문 블록 렌더러 (지원 블록 9종, 미지원 블록은 건너뜀)
 * @param blocks - 내부 블록 모델 배열
 * @param headingOffset - 제목 태그 수준 오프셋
 */
export function NotionBlocks({ blocks, headingOffset = 0 }: NotionBlocksProps) {
  // 최상위 제목 중 가장 높은 수준을 기준으로 삼아 첫 제목이 h(offset+1)이 되게 한다
  const topLevels = blocks.flatMap(block =>
    block.type === 'heading' ? [block.level] : []
  )
  const shift =
    headingOffset > 0 && topLevels.length > 0 ? Math.min(...topLevels) - 1 : 0

  return (
    <RenderBlocks
      blocks={blocks}
      headingOffset={headingOffset - shift}
      depth={0}
      listDepth={0}
    />
  )
}

interface RenderBlocksProps {
  blocks: Block[]
  headingOffset: number
  /** 컨테이너(목록·인용·콜아웃) 중첩 깊이 */
  depth: number
  /** 목록 중첩 단계 (기호 선택용) */
  listDepth: number
  /** 목록 하위 블록처럼 간격을 좁게 표시 */
  tight?: boolean
}

/** 블록 배열을 재귀적으로 렌더링 (빈 배열·깊이 초과는 아무것도 그리지 않음) */
function RenderBlocks({
  blocks,
  headingOffset,
  depth,
  listDepth,
  tight = false,
}: RenderBlocksProps) {
  if (depth > MAX_DEPTH) return null

  // 그릴 수 있는 블록만 남겨 빈 컨테이너가 생기지 않게 한다
  const visible = blocks.filter(isRenderableBlock)
  if (visible.length === 0) return null

  return (
    <div className={tight ? 'space-y-1' : 'space-y-4'}>
      {visible.map(block => (
        <BlockView
          key={block.id}
          block={block}
          headingOffset={headingOffset}
          depth={depth}
          listDepth={listDepth}
        />
      ))}
    </div>
  )
}

/** 지원하는 종류이고 내용이 있는 블록인지 확인 (미지원·알 수 없는 타입·빈 문단은 제외) */
function isRenderableBlock(block: Block): boolean {
  switch (block.type) {
    case 'paragraph':
      return block.text.some(segment => segment.text !== '')
    case 'heading':
    case 'list':
    case 'code':
    case 'image':
    case 'quote':
    case 'callout':
    case 'divider':
    case 'table':
      return true
    default:
      return false
  }
}

interface BlockViewProps {
  block: Block
  headingOffset: number
  depth: number
  listDepth: number
}

/** 블록 한 개를 종류에 맞는 시맨틱 요소로 렌더링 */
function BlockView({ block, headingOffset, depth, listDepth }: BlockViewProps) {
  switch (block.type) {
    case 'heading': {
      const index = Math.max(0, Math.min(block.level - 1 + headingOffset, 5))
      const Tag = HEADING_TAGS[index]
      return (
        <Tag
          className={cn(
            'scroll-mt-20 leading-snug',
            HEADING_STYLES[block.level]
          )}
        >
          <RichTextView text={block.text} />
        </Tag>
      )
    }

    case 'paragraph':
      return (
        <p className="leading-7">
          <RichTextView text={block.text} />
        </p>
      )

    case 'list':
      return (
        <ListView
          block={block}
          headingOffset={headingOffset}
          depth={depth}
          listDepth={listDepth}
        />
      )

    case 'code':
      return <CodeBlockView block={block} />

    case 'image':
      return <ImageBlockView block={block} />

    case 'quote':
      return (
        <blockquote className="border-primary border-l-4 pl-4">
          <p className="leading-7">
            <RichTextView text={block.text} />
          </p>
          {block.children && (
            <div className="mt-2">
              <RenderBlocks
                blocks={block.children}
                headingOffset={headingOffset}
                depth={depth + 1}
                listDepth={0}
              />
            </div>
          )}
        </blockquote>
      )

    case 'callout':
      return (
        <aside
          role="note"
          className="bg-muted flex gap-3 rounded-lg border p-4"
        >
          {block.icon && (
            <span aria-hidden="true" className="text-xl leading-7">
              {block.icon}
            </span>
          )}
          <div className="min-w-0 flex-1 space-y-2">
            <p className="leading-7">
              <RichTextView text={block.text} />
            </p>
            {block.children && (
              <RenderBlocks
                blocks={block.children}
                headingOffset={headingOffset}
                depth={depth + 1}
                listDepth={0}
              />
            )}
          </div>
        </aside>
      )

    case 'divider':
      return <hr className="border-border my-2" />

    case 'table':
      return <TableBlockView block={block} />

    case 'unsupported':
    default:
      // 미지원·알 수 없는 블록은 안전하게 생략한다
      return null
  }
}

interface ListViewProps {
  block: ListBlock
  headingOffset: number
  depth: number
  listDepth: number
}

/** 목록 (항목의 하위 블록을 재귀 렌더링, 중첩 단계별로 기호 변경) */
function ListView({ block, headingOffset, depth, listDepth }: ListViewProps) {
  const ListTag = block.ordered ? 'ol' : 'ul'
  const styles = block.ordered ? LIST_STYLES.ordered : LIST_STYLES.unordered

  return (
    <ListTag className={cn('space-y-1 pl-6 leading-7', styles[listDepth % 3])}>
      {block.items.map(item => (
        <li key={item.id} className="pl-1">
          <RichTextView text={item.text} />
          {item.children && item.children.length > 0 && (
            <div className="mt-1">
              <RenderBlocks
                blocks={item.children}
                headingOffset={headingOffset}
                depth={depth + 1}
                listDepth={listDepth + 1}
                tight
              />
            </div>
          )}
        </li>
      ))}
    </ListTag>
  )
}
