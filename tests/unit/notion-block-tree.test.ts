/**
 * 노션 본문 블록 트리 조회 테스트
 * 실제 노션 호출 대신 가짜 `listChildren`을 주입해 재귀·페이지네이션·깊이/개수 한도를 검증한다.
 */

import { describe, expect, it, vi } from 'vitest'
import { MAX_BLOCK_COUNT, MAX_BLOCK_DEPTH } from '@/lib/constants'
import {
  fetchBlockTree,
  type ListChildren,
} from '@/lib/utils/notion-block-tree'
import { loadBlockChildrenMap } from '@tests/fixtures/notion'
import { makeBlock } from '@tests/helpers/notion-block-factory'

const ROOT_PAGE_ID = 'aaaaaaaa-0000-4000-8000-000000000001'
const EMPTY_PAGE_ID = 'aaaaaaaa-0000-4000-8000-000000000002'
const UNSUPPORTED_ONLY_PAGE_ID = 'aaaaaaaa-0000-4000-8000-000000000003'
const NESTED_LIST_ID = 'bbbbbbbb-0000-4000-8000-000000000004'
const TABLE_ID = 'bbbbbbbb-0000-4000-8000-000000000016'

/** 픽스처의 전체 블록 수: 루트 18 + 중첩 목록 2 + 표 행 2 */
const FIXTURE_TOTAL_BLOCKS = 22
/** 픽스처의 최대 깊이: 루트 자식(1) → 목록 하위(2) → 그 하위(3) */
const FIXTURE_DEPTH = 3

type BlockMap = Record<string, unknown[]>

/**
 * 부모 id → 자식 목록 맵으로 가짜 조회 함수를 만든다 (pageSize 단위로 커서 페이지네이션)
 * 없는 부모는 빈 목록을 돌려준다.
 */
function createListChildren(map: BlockMap, pageSize = 100) {
  return vi.fn(async (blockId: string, cursor?: string) => {
    const all = (map[blockId] ?? []) as Awaited<
      ReturnType<ListChildren>
    >['results']
    const start = cursor === undefined ? 0 : Number(cursor)
    const end = start + pageSize
    return {
      results: all.slice(start, end),
      has_more: end < all.length,
      next_cursor: end < all.length ? String(end) : null,
    }
  })
}

const generousLimits = { maxDepth: 10, maxBlocks: 10_000 }

describe('fetchBlockTree (픽스처 본문)', () => {
  it('중첩 목록·표 행까지 모두 조회하고 한도 플래그는 꺼져 있다', async () => {
    const listChildren = createListChildren(loadBlockChildrenMap())
    const { nodes, truncated, depthLimited } = await fetchBlockTree(
      listChildren,
      ROOT_PAGE_ID,
      generousLimits
    )

    expect(nodes).toHaveLength(18)
    expect(truncated).toBe(false)
    expect(depthLimited).toBe(false)

    // 3단계 중첩 목록: 블록 4 → 101 → 102
    const nested = nodes[3]
    expect(nested.block.id).toBe(NESTED_LIST_ID)
    expect(nested.children).toHaveLength(1)
    expect(nested.children[0].children).toHaveLength(1)
    expect(nested.children[0].children[0].children).toHaveLength(0)

    // 표: 행 2개
    const table = nodes.find(node => node.block.type === 'table')
    expect(table?.block.id).toBe(TABLE_ID)
    expect(table?.children).toHaveLength(2)
    expect(table?.children.every(row => row.block.type === 'table_row')).toBe(
      true
    )
  })

  it('하위가 있는 블록만 추가 조회한다 (루트·중첩 목록 2단계·표 = 4번)', async () => {
    const listChildren = createListChildren(loadBlockChildrenMap())
    await fetchBlockTree(listChildren, ROOT_PAGE_ID, generousLimits)

    const requestedIds = listChildren.mock.calls.map(([blockId]) => blockId)
    expect(requestedIds).toHaveLength(4)
    expect(requestedIds).toContain(ROOT_PAGE_ID)
    expect(requestedIds).toContain(NESTED_LIST_ID)
    expect(requestedIds).toContain(TABLE_ID)
  })

  it('본문이 비어 있으면 빈 결과, 한도 플래그도 꺼져 있다', async () => {
    const listChildren = createListChildren(loadBlockChildrenMap())
    await expect(
      fetchBlockTree(listChildren, EMPTY_PAGE_ID, generousLimits)
    ).resolves.toEqual({ nodes: [], truncated: false, depthLimited: false })
  })

  it('지원하지 않는 블록만 있어도 노드는 만들고, 그 하위는 조회하지 않는다', async () => {
    const listChildren = createListChildren(loadBlockChildrenMap())
    const { nodes } = await fetchBlockTree(
      listChildren,
      UNSUPPORTED_ONLY_PAGE_ID,
      generousLimits
    )
    expect(nodes.map(node => node.block.type)).toEqual(['bookmark', 'embed'])
    expect(listChildren).toHaveBeenCalledTimes(1)
  })
})

describe('fetchBlockTree (깊이 한도)', () => {
  /** 한도 경계 확인 */
  async function run(maxDepth: number) {
    const listChildren = createListChildren(loadBlockChildrenMap())
    const result = await fetchBlockTree(listChildren, ROOT_PAGE_ID, {
      maxDepth,
      maxBlocks: 10_000,
    })
    return { ...result, listChildren }
  }

  it('maxDepth=1: 루트의 자식만 가져오고 하위는 생략한다', async () => {
    const { nodes, depthLimited, listChildren } = await run(1)
    expect(depthLimited).toBe(true)
    expect(nodes).toHaveLength(18)
    expect(nodes[3].children).toEqual([])
    expect(listChildren).toHaveBeenCalledTimes(1)
  })

  it('maxDepth=2: 중첩 목록의 둘째 단계까지, 표 행은 포함한다', async () => {
    const { nodes, depthLimited } = await run(2)
    expect(depthLimited).toBe(true)
    expect(nodes[3].children).toHaveLength(1)
    expect(nodes[3].children[0].children).toEqual([])
  })

  it(`maxDepth=${FIXTURE_DEPTH - 1}(N-1)이면 생략, maxDepth=${FIXTURE_DEPTH}(N)이면 전부 포함 (경계값)`, async () => {
    const below = await run(FIXTURE_DEPTH - 1)
    expect(below.depthLimited).toBe(true)

    const exact = await run(FIXTURE_DEPTH)
    expect(exact.depthLimited).toBe(false)
    expect(exact.nodes[3].children[0].children).toHaveLength(1)

    const above = await run(FIXTURE_DEPTH + 1)
    expect(above.depthLimited).toBe(false)
  })

  it('실제 설정값(MAX_BLOCK_DEPTH)보다 깊은 본문은 그 깊이에서 멈춘다', async () => {
    // 깊이 MAX_BLOCK_DEPTH + 2 의 중첩 글머리 목록을 만든다
    const total = MAX_BLOCK_DEPTH + 2
    const map: BlockMap = {}
    for (let level = 1; level <= total; level++) {
      const parentId = level === 1 ? 'root' : `level-${level - 1}`
      map[parentId] = [
        makeBlock(
          'bulleted_list_item',
          { rich_text: [], color: 'default' },
          { id: `level-${level}`, hasChildren: level < total }
        ),
      ]
    }

    const listChildren = createListChildren(map)
    const { nodes, depthLimited } = await fetchBlockTree(listChildren, 'root', {
      maxDepth: MAX_BLOCK_DEPTH,
      maxBlocks: MAX_BLOCK_COUNT,
    })

    expect(depthLimited).toBe(true)
    // 루트 자식(1단계)부터 MAX_BLOCK_DEPTH 단계까지만 노드가 있다
    let depth = 0
    let cursor = nodes
    while (cursor.length > 0) {
      depth += 1
      cursor = cursor[0].children
    }
    expect(depth).toBe(MAX_BLOCK_DEPTH)
    expect(listChildren).toHaveBeenCalledTimes(MAX_BLOCK_DEPTH)
  })
})

describe('fetchBlockTree (개수 한도)', () => {
  async function run(maxBlocks: number) {
    const listChildren = createListChildren(loadBlockChildrenMap())
    return fetchBlockTree(listChildren, ROOT_PAGE_ID, {
      maxDepth: 10,
      maxBlocks,
    })
  }

  /** 노드 수를 재귀로 센다 */
  function countNodes(nodes: Awaited<ReturnType<typeof run>>['nodes']): number {
    return nodes.reduce((sum, node) => sum + 1 + countNodes(node.children), 0)
  }

  it(`전체 블록 수와 같은 한도(${FIXTURE_TOTAL_BLOCKS})면 모두 포함하고 생략 표시가 없다 (N)`, async () => {
    const { nodes, truncated } = await run(FIXTURE_TOTAL_BLOCKS)
    expect(truncated).toBe(false)
    expect(countNodes(nodes)).toBe(FIXTURE_TOTAL_BLOCKS)
  })

  it(`한도가 하나 모자라면(${FIXTURE_TOTAL_BLOCKS - 1}) 생략 표시를 켜고 한도 개수까지만 담는다 (N-1)`, async () => {
    const { nodes, truncated } = await run(FIXTURE_TOTAL_BLOCKS - 1)
    expect(truncated).toBe(true)
    expect(countNodes(nodes)).toBe(FIXTURE_TOTAL_BLOCKS - 1)
  })

  it('한도가 루트 자식 수보다 작으면 루트에서 잘리고 하위는 조회하지 않는다', async () => {
    const listChildren = createListChildren(loadBlockChildrenMap())
    const { nodes, truncated } = await fetchBlockTree(
      listChildren,
      ROOT_PAGE_ID,
      { maxDepth: 10, maxBlocks: 5 }
    )
    expect(truncated).toBe(true)
    expect(nodes).toHaveLength(5)
    expect(countNodes(nodes)).toBe(5)
  })

  it('한도가 0이면 아무것도 담지 않고 생략 표시를 켠다', async () => {
    const { nodes, truncated } = await run(0)
    expect(nodes).toEqual([])
    expect(truncated).toBe(true)
  })

  it('본문이 비어 있으면 한도가 0이어도 생략으로 보지 않는다', async () => {
    const listChildren = createListChildren(loadBlockChildrenMap())
    const result = await fetchBlockTree(listChildren, EMPTY_PAGE_ID, {
      maxDepth: 10,
      maxBlocks: 0,
    })
    expect(result.truncated).toBe(false)
  })
})

describe('fetchBlockTree (페이지네이션·예외)', () => {
  it('100건을 넘는 자식 목록은 커서로 끝까지 조회한다', async () => {
    const children = Array.from({ length: 250 }, (_, index) =>
      makeBlock('paragraph', { rich_text: [] }, { id: `p-${index}` })
    )
    const listChildren = createListChildren({ root: children }, 100)

    const { nodes, truncated } = await fetchBlockTree(
      listChildren,
      'root',
      generousLimits
    )

    expect(nodes).toHaveLength(250)
    expect(nodes.map(node => node.block.id)).toEqual(
      children.map(child => (child as { id: string }).id)
    )
    expect(truncated).toBe(false)
    expect(listChildren).toHaveBeenCalledTimes(3)
    expect(listChildren).toHaveBeenNthCalledWith(2, 'root', '100')
  })

  it('type이 없는 부분 객체는 건너뛰고 개수 한도에도 세지 않는다', async () => {
    const listChildren = createListChildren({
      root: [
        { id: 'partial-1' },
        makeBlock('paragraph', { rich_text: [] }, { id: 'real-1' }),
        { id: 'partial-2' },
        makeBlock('paragraph', { rich_text: [] }, { id: 'real-2' }),
      ],
    })

    const { nodes, truncated } = await fetchBlockTree(listChildren, 'root', {
      maxDepth: 10,
      maxBlocks: 2,
    })

    expect(nodes.map(node => node.block.id)).toEqual(['real-1', 'real-2'])
    expect(truncated).toBe(false)
  })

  it('has_children가 true여도 렌더링 대상이 아닌 종류는 하위를 조회하지 않는다', async () => {
    const listChildren = createListChildren({
      root: [
        makeBlock(
          'bookmark',
          { url: 'https://example.com', caption: [] },
          { id: 'bookmark-1', hasChildren: true }
        ),
        makeBlock(
          'toggle',
          { rich_text: [] },
          { id: 'toggle-1', hasChildren: true }
        ),
      ],
      'bookmark-1': [makeBlock('paragraph', { rich_text: [] })],
      'toggle-1': [makeBlock('paragraph', { rich_text: [] })],
    })

    const { nodes } = await fetchBlockTree(listChildren, 'root', generousLimits)
    expect(nodes).toHaveLength(2)
    expect(nodes.every(node => node.children.length === 0)).toBe(true)
    expect(listChildren).toHaveBeenCalledTimes(1)
  })

  it('하위 블록 조회가 실패하면 부분 결과 없이 오류를 그대로 던진다', async () => {
    const failure = new Error('노션 500: 하위 블록 조회 실패')
    const base = createListChildren({
      root: [
        makeBlock(
          'bulleted_list_item',
          { rich_text: [] },
          { id: 'parent', hasChildren: true }
        ),
      ],
    })
    const listChildren: ListChildren = async (blockId, cursor) => {
      if (blockId === 'parent') throw failure
      return base(blockId, cursor)
    }

    await expect(
      fetchBlockTree(listChildren, 'root', generousLimits)
    ).rejects.toBe(failure)
  })

  it('루트 조회가 실패해도 오류를 그대로 던진다', async () => {
    const failure = new Error('노션 429')
    const listChildren: ListChildren = async () => {
      throw failure
    }
    await expect(
      fetchBlockTree(listChildren, 'root', generousLimits)
    ).rejects.toBe(failure)
  })

  it('형제 블록의 하위 조회는 병렬로 시작한다', async () => {
    const started: string[] = []
    const releases: Array<() => void> = []
    const listChildren: ListChildren = async blockId => {
      if (blockId === 'root') {
        return {
          results: ['a', 'b', 'c'].map(id =>
            makeBlock(
              'bulleted_list_item',
              { rich_text: [] },
              { id, hasChildren: true }
            )
          ),
          has_more: false,
          next_cursor: null,
        }
      }
      started.push(blockId)
      await new Promise<void>(resolve => releases.push(resolve))
      return { results: [], has_more: false, next_cursor: null }
    }

    const promise = fetchBlockTree(listChildren, 'root', generousLimits)
    await new Promise(resolve => setTimeout(resolve, 0))
    // 하나도 끝나기 전에 세 형제의 하위 조회가 모두 시작되어 있다
    expect(started.sort()).toEqual(['a', 'b', 'c'])

    for (const release of releases) release()
    await promise
  })
})
