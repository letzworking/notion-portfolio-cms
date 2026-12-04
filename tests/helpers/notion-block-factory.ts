/**
 * 테스트용 노션 블록 팩토리
 * 노션 블록 응답은 필드가 많아 손으로 쓰기 번거로우므로, 변환기가 읽는 필드만 정확히 채운
 * 가짜 블록을 만든다. 실제 응답과 같은 구조(`type` 키 아래에 페이로드)를 따른다.
 */

import type {
  BlockObjectResponse,
  RichTextItemResponse,
} from '@notionhq/client/build/src/api-endpoints'
import type { NotionBlockNode } from '@/lib/utils/notion-block-parser'

/** 리치 텍스트 조각 옵션 */
export interface RichTextOptions {
  bold?: boolean
  italic?: boolean
  code?: boolean
  strikethrough?: boolean
  underline?: boolean
  /** 링크 주소 (없으면 null) */
  href?: string | null
}

/** 노션 rich_text 조각 하나를 만든다 */
export function makeRichText(
  text: string,
  options: RichTextOptions = {}
): RichTextItemResponse {
  const href = options.href ?? null
  return {
    type: 'text',
    text: { content: text, link: href ? { url: href } : null },
    annotations: {
      bold: options.bold ?? false,
      italic: options.italic ?? false,
      strikethrough: options.strikethrough ?? false,
      underline: options.underline ?? false,
      code: options.code ?? false,
      color: 'default',
    },
    plain_text: text,
    href,
  }
}

/** 블록 옵션 */
export interface BlockOptions {
  /** 지정하지 않으면 순번으로 자동 생성 */
  id?: string
  hasChildren?: boolean
}

let sequence = 0

/** 노션 블록 응답 하나를 만든다 (페이로드는 `type` 키 아래에 둔다) */
export function makeBlock(
  type: string,
  payload: Record<string, unknown>,
  options: BlockOptions = {}
): BlockObjectResponse {
  sequence += 1
  return {
    object: 'block',
    id: options.id ?? `block-${sequence}`,
    type,
    has_children: options.hasChildren ?? false,
    archived: false,
    in_trash: false,
    created_time: '2026-01-01T00:00:00.000Z',
    last_edited_time: '2026-01-01T00:00:00.000Z',
    parent: { type: 'page_id', page_id: 'page-parent' },
    [type]: payload,
  } as unknown as BlockObjectResponse
}

/** 블록 노드 옵션 */
export interface NodeOptions {
  id?: string
  children?: NotionBlockNode[]
}

/** 블록과 자식으로 이루어진 노드를 만든다 */
export function makeNode(
  type: string,
  payload: Record<string, unknown>,
  options: NodeOptions = {}
): NotionBlockNode {
  const children = options.children ?? []
  return {
    block: makeBlock(type, payload, {
      id: options.id,
      hasChildren: children.length > 0,
    }),
    children,
  }
}

/** `rich_text`만 가진 블록(문단·제목·인용·목록 항목 등)의 노드를 만든다 */
export function makeTextNode(
  type: string,
  text: string | RichTextItemResponse[],
  options: NodeOptions & { extra?: Record<string, unknown> } = {}
): NotionBlockNode {
  const richText = typeof text === 'string' ? [makeRichText(text)] : text
  return makeNode(
    type,
    { rich_text: richText, color: 'default', ...options.extra },
    options
  )
}
