/**
 * 노션 본문 블록 트리 조회 (재귀 + 페이지네이션 + 한도)
 * 실제 노션 호출은 `listChildren`으로 주입받아, 가짜 응답으로 깊이·개수 한도를 단독 검증할 수 있다.
 */

import type { BlockObjectResponse } from '@notionhq/client/build/src/api-endpoints'
import type { NotionBlockNode } from '@/lib/utils/notion-block-parser'
import {
  collectAllPages,
  type PageQueryResult,
} from '@/lib/utils/notion-pagination'

/** 하위 블록까지 조회할 가치가 있는(렌더링 대상인) 블록 종류 */
const BLOCKS_WITH_CHILDREN = new Set<string>([
  'paragraph',
  'heading_1',
  'heading_2',
  'heading_3',
  'bulleted_list_item',
  'numbered_list_item',
  'to_do',
  'quote',
  'callout',
  'table',
])

/** 한 블록의 자식 한 페이지를 조회하는 함수 (첫 호출은 cursor 없음) */
export type ListChildren = (
  blockId: string,
  cursor?: string
) => Promise<PageQueryResult<{ id: string } | BlockObjectResponse>>

/** 조회 한도와 결과 */
export interface BlockTreeLimits {
  /** 최대 깊이 (루트의 자식 = 깊이 1) */
  maxDepth: number
  /** 프로젝트 하나당 최대 블록 수 */
  maxBlocks: number
}

/** 조회 결과 */
export interface BlockTreeResult {
  nodes: NotionBlockNode[]
  /** 블록 수 한도를 넘어 일부를 생략함 */
  truncated: boolean
  /** 깊이 한도를 넘어 하위를 생략함 */
  depthLimited: boolean
}

/**
 * 블록 트리를 재귀로 조회한다
 * - 형제 블록의 하위 조회는 병렬로 하되(동시 호출 수는 `listChildren` 쪽 제한기가 담당), 총 개수와 깊이를 제한한다
 * @param listChildren - 자식 한 페이지 조회 함수
 * @param rootId - 루트 블록(페이지) id
 * @param limits - 깊이·개수 한도
 */
export async function fetchBlockTree(
  listChildren: ListChildren,
  rootId: string,
  limits: BlockTreeLimits
): Promise<BlockTreeResult> {
  let remaining = limits.maxBlocks
  let truncated = false
  let depthLimited = false

  const walk = async (
    blockId: string,
    depth: number
  ): Promise<NotionBlockNode[]> => {
    const results = await collectAllPages(cursor =>
      listChildren(blockId, cursor)
    )

    const nodes: NotionBlockNode[] = []
    for (const result of results) {
      if (!('type' in result)) continue
      if (remaining <= 0) {
        truncated = true
        break
      }
      remaining -= 1
      nodes.push({ block: result, children: [] })
    }

    await Promise.all(
      nodes.map(async node => {
        if (!node.block.has_children) return
        if (!BLOCKS_WITH_CHILDREN.has(node.block.type)) return
        if (depth >= limits.maxDepth) {
          depthLimited = true
          return
        }
        node.children = await walk(node.block.id, depth + 1)
      })
    )
    return nodes
  }

  const nodes = await walk(rootId, 1)
  return { nodes, truncated, depthLimited }
}
