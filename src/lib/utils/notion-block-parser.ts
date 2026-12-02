/**
 * 노션 본문 블록 → 내부 Block 모델 변환 (F004)
 *
 * 노션 호출과 무관한 순수 변환 모듈이다. 서비스 계층이 블록 트리(블록 + 자식)를 만들어 넘기면
 * 렌더러가 쓰는 `Block[]`으로 바꾼다. 노션 원본 객체는 컴포넌트까지 전달하지 않는다.
 *
 * 규칙
 * - 지원하는 블록: 제목·문단·글머리/번호 목록·할 일·코드·이미지·인용·콜아웃·구분선·표
 * - 연속된 같은 종류의 목록 항목은 하나의 ListBlock으로 묶는다 (할 일은 체크 표시 접두를 붙인 글머리 항목)
 * - 그 밖의 블록은 UnsupportedBlock으로 두고 렌더링하지 않는다 (서비스가 종류를 로그로 남긴다)
 * - 이미지·링크는 http(s)만 허용한다 (링크는 mailto 포함, 그 밖의 주소는 버린다)
 */

import type {
  BlockObjectResponse,
  RichTextItemResponse,
} from '@notionhq/client/build/src/api-endpoints'
import type {
  Block,
  ListBlock,
  ListItem,
  RichText,
  RichTextSegment,
} from '@/types/block'

/** 블록과 그 자식 (서비스가 재귀 조회로 만든다) */
export interface NotionBlockNode {
  block: BlockObjectResponse
  children: NotionBlockNode[]
}

/** http·https 주소인지 확인 */
function isHttpUrl(value: string): boolean {
  try {
    const { protocol } = new URL(value)
    return protocol === 'http:' || protocol === 'https:'
  } catch {
    return false
  }
}

/** 노션 rich_text 배열 → 리치 텍스트 (굵게·기울임·코드·링크만 유지) */
export function convertRichText(items: RichTextItemResponse[]): RichText {
  const segments: RichText = []

  for (const item of items) {
    if (!item.plain_text) continue

    const segment: RichTextSegment = { text: item.plain_text }
    const { bold, italic, code } = item.annotations
    if (bold) segment.bold = true
    if (italic) segment.italic = true
    if (code) segment.code = true
    if (
      item.href &&
      (isHttpUrl(item.href) || item.href.startsWith('mailto:'))
    ) {
      segment.href = item.href
    }
    segments.push(segment)
  }
  return segments
}

/** 리치 텍스트를 평문으로 (코드 블록·캡션용) */
function toPlainText(items: RichTextItemResponse[]): string {
  return items.map(item => item.plain_text).join('')
}

/** 표 행(table_row)의 셀들을 읽는다 */
function readTableRows(children: NotionBlockNode[]): RichText[][] {
  const rows: RichText[][] = []
  for (const child of children) {
    if (child.block.type === 'table_row') {
      rows.push(child.block.table_row.cells.map(convertRichText))
    }
  }
  return rows
}

/** 이미지 블록 주소 (external / file 모두 http(s)만) */
function readImageUrl(
  block: Extract<BlockObjectResponse, { type: 'image' }>
): string | undefined {
  const { image } = block
  const url = image.type === 'external' ? image.external.url : image.file.url
  return isHttpUrl(url) ? url : undefined
}

/** 목록으로 묶을 수 있는 블록의 종류 (글머리·할 일 = 글머리, 번호 = 번호) */
function listKind(block: BlockObjectResponse): 'bulleted' | 'numbered' | null {
  if (block.type === 'bulleted_list_item' || block.type === 'to_do') {
    return 'bulleted'
  }
  if (block.type === 'numbered_list_item') return 'numbered'
  return null
}

/** 목록 항목 하나로 변환 */
function convertListItem(node: NotionBlockNode): ListItem {
  const { block } = node
  let text: RichText = []

  if (block.type === 'bulleted_list_item') {
    text = convertRichText(block.bulleted_list_item.rich_text)
  } else if (block.type === 'numbered_list_item') {
    text = convertRichText(block.numbered_list_item.rich_text)
  } else if (block.type === 'to_do') {
    const mark = block.to_do.checked ? '☑ ' : '☐ '
    text = [{ text: mark }, ...convertRichText(block.to_do.rich_text)]
  }

  const children = convertBlocks(node.children)
  return children.length > 0
    ? { id: block.id, text, children }
    : { id: block.id, text }
}

/**
 * 블록 하나를 내부 모델로 변환 (목록 묶기는 `convertBlocks`가 담당)
 * 문단·제목에 들여쓴 자식이 있으면 바로 뒤에 같은 수준으로 이어 붙여 내용이 사라지지 않게 한다.
 */
function convertSingle(node: NotionBlockNode): Block[] {
  const { block } = node
  const id = block.id

  switch (block.type) {
    case 'heading_1':
    case 'heading_2':
    case 'heading_3': {
      const heading =
        block.type === 'heading_1'
          ? { level: 1 as const, richText: block.heading_1.rich_text }
          : block.type === 'heading_2'
            ? { level: 2 as const, richText: block.heading_2.rich_text }
            : { level: 3 as const, richText: block.heading_3.rich_text }
      const level = heading.level
      const text = convertRichText(heading.richText)
      return [
        { id, type: 'heading', level, text },
        ...convertBlocks(node.children),
      ]
    }
    case 'paragraph':
      return [
        {
          id,
          type: 'paragraph',
          text: convertRichText(block.paragraph.rich_text),
        },
        ...convertBlocks(node.children),
      ]
    case 'code': {
      const language =
        block.code.language === 'plain text' ? '' : block.code.language
      return [
        { id, type: 'code', language, code: toPlainText(block.code.rich_text) },
      ]
    }
    case 'image': {
      const url = readImageUrl(block)
      if (!url) {
        return [{ id, type: 'unsupported', sourceType: 'image(unsafe-url)' }]
      }
      const caption = toPlainText(block.image.caption)
      return [
        caption
          ? { id, type: 'image', url, alt: caption, caption }
          : { id, type: 'image', url, alt: '' },
      ]
    }
    case 'quote': {
      const children = convertBlocks(node.children)
      const text = convertRichText(block.quote.rich_text)
      return [
        children.length > 0
          ? { id, type: 'quote', text, children }
          : { id, type: 'quote', text },
      ]
    }
    case 'callout': {
      const children = convertBlocks(node.children)
      const text = convertRichText(block.callout.rich_text)
      const icon =
        block.callout.icon?.type === 'emoji'
          ? block.callout.icon.emoji
          : undefined
      return [
        {
          id,
          type: 'callout',
          text,
          ...(icon ? { icon } : {}),
          ...(children.length > 0 ? { children } : {}),
        },
      ]
    }
    case 'divider':
      return [{ id, type: 'divider' }]
    case 'table':
      return [
        {
          id,
          type: 'table',
          hasHeaderRow: block.table.has_column_header,
          hasHeaderColumn: block.table.has_row_header,
          rows: readTableRows(node.children),
        },
      ]
    default:
      return [{ id, type: 'unsupported', sourceType: block.type }]
  }
}

/**
 * 블록 트리를 내부 Block 배열로 변환
 * 연속된 같은 종류의 목록 항목(글머리·할 일 / 번호)을 하나의 ListBlock으로 묶는다.
 * @param nodes - 같은 부모를 가진 블록 노드 목록
 */
export function convertBlocks(nodes: NotionBlockNode[]): Block[] {
  const result: Block[] = []
  let currentList: ListBlock | null = null
  let currentKind: 'bulleted' | 'numbered' | null = null

  for (const node of nodes) {
    const kind = listKind(node.block)

    if (kind) {
      if (!currentList || currentKind !== kind) {
        currentList = {
          id: node.block.id,
          type: 'list',
          ordered: kind === 'numbered',
          items: [],
        }
        currentKind = kind
        result.push(currentList)
      }
      currentList.items.push(convertListItem(node))
      continue
    }

    currentList = null
    currentKind = null
    result.push(...convertSingle(node))
  }

  return result
}

/**
 * 변환 결과에서 지원하지 않는 블록의 종류별 개수를 센다 (중첩 포함, 로그용)
 * @param blocks - 변환된 블록 배열
 */
export function countUnsupported(blocks: Block[]): Record<string, number> {
  const counts: Record<string, number> = {}

  const visit = (list: Block[]) => {
    for (const block of list) {
      if (block.type === 'unsupported') {
        const key = block.sourceType ?? 'unknown'
        counts[key] = (counts[key] ?? 0) + 1
      } else if (block.type === 'list') {
        for (const item of block.items) if (item.children) visit(item.children)
      } else if (
        (block.type === 'quote' || block.type === 'callout') &&
        block.children
      ) {
        visit(block.children)
      }
    }
  }
  visit(blocks)
  return counts
}
