/**
 * 노션 본문 블록 → 내부 Block 모델 변환 테스트 (F004)
 * 지원 블록 9종 변환, 리치 텍스트 주석, 목록 묶기, 위험 주소 무력화, 미지원 블록 집계.
 */

import { describe, expect, it } from 'vitest'
import {
  convertBlocks,
  convertRichText,
  countUnsupported,
} from '@/lib/utils/notion-block-parser'
import { fetchBlockTree } from '@/lib/utils/notion-block-tree'
import type { Block } from '@/types/block'
import { loadBlockChildren } from '@tests/fixtures/notion'
import {
  makeNode,
  makeRichText,
  makeTextNode,
} from '@tests/helpers/notion-block-factory'

/** 픽스처 블록 id (`bbbbbbbb-0000-4000-8000-` + 12자리 번호) */
const blockId = (n: number) =>
  `bbbbbbbb-0000-4000-8000-${String(n).padStart(12, '0')}`

const ROOT_PAGE_ID = 'aaaaaaaa-0000-4000-8000-000000000001'

describe('convertRichText', () => {
  it('주석이 없으면 text만 가진 조각', () => {
    expect(convertRichText([makeRichText('평문')])).toEqual([{ text: '평문' }])
  })

  it('굵게·기울임·코드를 각각 true로 옮기고, 꺼진 주석은 키 자체를 만들지 않는다', () => {
    const [bold, italic, code] = convertRichText([
      makeRichText('b', { bold: true }),
      makeRichText('i', { italic: true }),
      makeRichText('c', { code: true }),
    ])
    expect(bold).toEqual({ text: 'b', bold: true })
    expect(italic).toEqual({ text: 'i', italic: true })
    expect(code).toEqual({ text: 'c', code: true })
    expect(Object.keys(bold)).not.toContain('italic')
  })

  it('주석을 조합할 수 있다 (굵게+기울임+코드+링크)', () => {
    expect(
      convertRichText([
        makeRichText('all', {
          bold: true,
          italic: true,
          code: true,
          href: 'https://example.com',
        }),
      ])
    ).toEqual([
      {
        text: 'all',
        bold: true,
        italic: true,
        code: true,
        href: 'https://example.com',
      },
    ])
  })

  it('지원하지 않는 주석(취소선·밑줄·색상)은 버린다', () => {
    expect(
      convertRichText([
        makeRichText('x', { strikethrough: true, underline: true }),
      ])
    ).toEqual([{ text: 'x' }])
  })

  it('빈 텍스트 조각은 건너뛰고, 빈 배열은 빈 배열', () => {
    expect(
      convertRichText([
        makeRichText(''),
        makeRichText('남음'),
        makeRichText(''),
      ])
    ).toEqual([{ text: '남음' }])
    expect(convertRichText([])).toEqual([])
  })

  it('http·https·mailto 링크는 유지한다', () => {
    for (const href of [
      'https://example.com/a?b=1#c',
      'http://example.com',
      'mailto:hello@example.com',
    ]) {
      expect(convertRichText([makeRichText('링크', { href })])).toEqual([
        { text: '링크', href },
      ])
    }
  })

  it('보안: javascript:·data:·vbscript:·file:·ftp:·상대 경로·해석 불가 주소는 링크로 만들지 않고 글자만 남긴다', () => {
    for (const href of [
      'javascript:alert(1)',
      'JAVASCRIPT:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      'file:///etc/passwd',
      'ftp://example.com/file',
      '/projects',
      '#anchor',
      'not a url',
    ]) {
      const [segment] = convertRichText([makeRichText('눌러보세요', { href })])
      expect(segment, href).toEqual({ text: '눌러보세요' })
      expect(segment, href).not.toHaveProperty('href')
    }
  })

  it('HTML 문자는 해석하지 않고 문자열 그대로 둔다', () => {
    const raw = '<img src=x onerror=alert(1)> & "q"'
    expect(convertRichText([makeRichText(raw)])).toEqual([{ text: raw }])
  })
})

describe('convertBlocks (지원 블록 9종)', () => {
  it('제목 1~3단계', () => {
    expect(
      convertBlocks([
        makeTextNode('heading_1', '큰 제목', { id: 'h1' }),
        makeTextNode('heading_2', '중간 제목', { id: 'h2' }),
        makeTextNode('heading_3', '작은 제목', { id: 'h3' }),
      ])
    ).toEqual([
      { id: 'h1', type: 'heading', level: 1, text: [{ text: '큰 제목' }] },
      { id: 'h2', type: 'heading', level: 2, text: [{ text: '중간 제목' }] },
      { id: 'h3', type: 'heading', level: 3, text: [{ text: '작은 제목' }] },
    ])
  })

  it('문단', () => {
    expect(
      convertBlocks([makeTextNode('paragraph', '본문', { id: 'p1' })])
    ).toEqual([{ id: 'p1', type: 'paragraph', text: [{ text: '본문' }] }])
  })

  it('빈 문단도 빈 텍스트의 문단으로 유지한다 (줄 간격)', () => {
    expect(
      convertBlocks([makeTextNode('paragraph', [], { id: 'empty' })])
    ).toEqual([{ id: 'empty', type: 'paragraph', text: [] }])
  })

  it('코드: 언어를 유지하고 여러 조각은 평문으로 이어 붙이며, plain text는 빈 언어', () => {
    const typed = makeNode(
      'code',
      {
        rich_text: [
          makeRichText('const a = '),
          makeRichText('1', { bold: true }),
        ],
        caption: [],
        language: 'typescript',
      },
      { id: 'code1' }
    )
    const plain = makeNode(
      'code',
      {
        rich_text: [makeRichText('그냥 텍스트')],
        caption: [],
        language: 'plain text',
      },
      { id: 'code2' }
    )
    expect(convertBlocks([typed, plain])).toEqual([
      {
        id: 'code1',
        type: 'code',
        language: 'typescript',
        code: 'const a = 1',
      },
      { id: 'code2', type: 'code', language: '', code: '그냥 텍스트' },
    ])
  })

  it('이미지: 캡션이 있으면 alt와 caption, 없으면 alt는 빈 문자열', () => {
    const withCaption = makeNode(
      'image',
      {
        type: 'external',
        external: { url: 'https://example.com/a.png' },
        caption: [makeRichText('설명 '), makeRichText('캡션')],
      },
      { id: 'img1' }
    )
    const withoutCaption = makeNode(
      'image',
      {
        type: 'file',
        file: {
          url: 'https://prod-files-secure.s3.us-west-2.amazonaws.com/b.png?X-Amz-Signature=x',
          expiry_time: '2026-11-20T10:00:00.000Z',
        },
        caption: [],
      },
      { id: 'img2' }
    )
    const result = convertBlocks([withCaption, withoutCaption])
    expect(result[0]).toEqual({
      id: 'img1',
      type: 'image',
      url: 'https://example.com/a.png',
      alt: '설명 캡션',
      caption: '설명 캡션',
    })
    expect(result[1]).toEqual({
      id: 'img2',
      type: 'image',
      url: 'https://prod-files-secure.s3.us-west-2.amazonaws.com/b.png?X-Amz-Signature=x',
      alt: '',
    })
    expect(result[1]).not.toHaveProperty('caption')
  })

  it('인용: 자식이 있으면 children을 담고, 없으면 키를 만들지 않는다', () => {
    const plain = makeTextNode('quote', '인용', { id: 'q1' })
    const nested = makeTextNode('quote', '바깥', {
      id: 'q2',
      children: [makeTextNode('paragraph', '안쪽', { id: 'q2-child' })],
    })
    const [first, second] = convertBlocks([plain, nested])
    expect(first).toEqual({ id: 'q1', type: 'quote', text: [{ text: '인용' }] })
    expect(first).not.toHaveProperty('children')
    expect(second).toEqual({
      id: 'q2',
      type: 'quote',
      text: [{ text: '바깥' }],
      children: [
        { id: 'q2-child', type: 'paragraph', text: [{ text: '안쪽' }] },
      ],
    })
  })

  it('콜아웃: 이모지 아이콘만 유지하고, 다른 아이콘·아이콘 없음은 icon 키가 없다', () => {
    const emoji = makeTextNode('callout', '이모지', {
      id: 'c1',
      extra: { icon: { type: 'emoji', emoji: '💡' } },
    })
    const external = makeTextNode('callout', '외부 아이콘', {
      id: 'c2',
      extra: {
        icon: {
          type: 'external',
          external: { url: 'https://example.com/i.png' },
        },
      },
    })
    const none = makeTextNode('callout', '아이콘 없음', {
      id: 'c3',
      extra: { icon: null },
    })
    const [a, b, c] = convertBlocks([emoji, external, none])
    expect(a).toEqual({
      id: 'c1',
      type: 'callout',
      text: [{ text: '이모지' }],
      icon: '💡',
    })
    expect(b).not.toHaveProperty('icon')
    expect(c).not.toHaveProperty('icon')
    expect(c).not.toHaveProperty('children')
  })

  it('콜아웃: 자식 블록을 담는다', () => {
    const [callout] = convertBlocks([
      makeTextNode('callout', '참고', {
        id: 'c',
        extra: { icon: { type: 'emoji', emoji: '📌' } },
        children: [makeTextNode('paragraph', '세부', { id: 'c-child' })],
      }),
    ])
    expect(callout).toMatchObject({
      type: 'callout',
      children: [{ id: 'c-child', type: 'paragraph' }],
    })
  })

  it('구분선', () => {
    expect(convertBlocks([makeNode('divider', {}, { id: 'd' })])).toEqual([
      { id: 'd', type: 'divider' },
    ])
  })

  it('표: 제목 행/열 플래그와 셀 리치 텍스트를 옮기고, table_row가 아닌 자식은 무시한다', () => {
    const row = (id: string, ...cells: string[]) =>
      makeNode(
        'table_row',
        {
          cells: cells.map(cell => [
            makeRichText(cell, { bold: cell === 'H' }),
          ]),
        },
        { id }
      )
    const [table] = convertBlocks([
      makeNode(
        'table',
        { table_width: 2, has_column_header: true, has_row_header: true },
        {
          id: 't',
          children: [
            row('r1', 'H', '값'),
            makeTextNode('paragraph', '표 안의 엉뚱한 블록'),
            row('r2', 'a', 'b'),
          ],
        }
      ),
    ])
    expect(table).toEqual({
      id: 't',
      type: 'table',
      hasHeaderRow: true,
      hasHeaderColumn: true,
      rows: [
        [[{ text: 'H', bold: true }], [{ text: '값' }]],
        [[{ text: 'a' }], [{ text: 'b' }]],
      ],
    })
  })

  it('표: 제목 행/열 플래그가 꺼져 있으면 false, 행이 없으면 빈 rows', () => {
    const [table] = convertBlocks([
      makeNode(
        'table',
        { table_width: 1, has_column_header: false, has_row_header: false },
        { id: 't' }
      ),
    ])
    expect(table).toEqual({
      id: 't',
      type: 'table',
      hasHeaderRow: false,
      hasHeaderColumn: false,
      rows: [],
    })
  })
})

describe('convertBlocks (목록 묶기·중첩)', () => {
  const bullet = (
    id: string,
    text: string,
    children: ReturnType<typeof makeNode>[] = []
  ) => makeTextNode('bulleted_list_item', text, { id, children })
  const numbered = (id: string, text: string) =>
    makeTextNode('numbered_list_item', text, { id })
  const todo = (id: string, text: string, checked: boolean) =>
    makeTextNode('to_do', text, { id, extra: { checked } })

  it('연속된 글머리 항목은 하나의 목록으로 묶고, 목록 id는 첫 항목 id', () => {
    expect(convertBlocks([bullet('b1', '하나'), bullet('b2', '둘')])).toEqual([
      {
        id: 'b1',
        type: 'list',
        ordered: false,
        items: [
          { id: 'b1', text: [{ text: '하나' }] },
          { id: 'b2', text: [{ text: '둘' }] },
        ],
      },
    ])
  })

  it('번호 항목은 ordered 목록으로 묶는다', () => {
    const [list] = convertBlocks([numbered('n1', '1'), numbered('n2', '2')])
    expect(list).toMatchObject({ type: 'list', ordered: true })
    expect((list as Extract<Block, { type: 'list' }>).items).toHaveLength(2)
  })

  it('글머리 → 번호로 바뀌면 목록을 나눈다', () => {
    const result = convertBlocks([
      bullet('b1', 'a'),
      numbered('n1', 'b'),
      numbered('n2', 'c'),
      bullet('b2', 'd'),
    ])
    expect(result.map(block => block.type)).toEqual(['list', 'list', 'list'])
    expect(
      result.map(block => (block as { ordered: boolean }).ordered)
    ).toEqual([false, true, false])
  })

  it('목록 사이에 다른 블록이 끼면 새 목록을 시작한다', () => {
    const result = convertBlocks([
      bullet('b1', 'a'),
      makeTextNode('paragraph', '끼어든 문단', { id: 'p' }),
      bullet('b2', 'b'),
    ])
    expect(result.map(block => block.type)).toEqual([
      'list',
      'paragraph',
      'list',
    ])
  })

  it('할 일은 체크 표시 접두를 붙인 글머리 항목이고 글머리 목록과 함께 묶인다', () => {
    const [list] = convertBlocks([
      bullet('b1', '일반'),
      todo('t1', '완료한 일', true),
      todo('t2', '남은 일', false),
    ]) as Extract<Block, { type: 'list' }>[]
    expect(list.ordered).toBe(false)
    expect(list.items).toEqual([
      { id: 'b1', text: [{ text: '일반' }] },
      { id: 't1', text: [{ text: '☑ ' }, { text: '완료한 일' }] },
      { id: 't2', text: [{ text: '☐ ' }, { text: '남은 일' }] },
    ])
  })

  it('중첩 목록: 자식이 있는 항목만 children 키를 갖는다', () => {
    const [list] = convertBlocks([
      bullet('b1', '부모', [
        bullet('b1-1', '자식', [bullet('b1-1-1', '손자')]),
      ]),
      bullet('b2', '형제'),
    ]) as Extract<Block, { type: 'list' }>[]

    expect(list.items).toHaveLength(2)
    expect(list.items[1]).toEqual({ id: 'b2', text: [{ text: '형제' }] })
    expect(list.items[1]).not.toHaveProperty('children')

    const child = list.items[0].children?.[0] as Extract<
      Block,
      { type: 'list' }
    >
    expect(child.type).toBe('list')
    expect(child.items[0].id).toBe('b1-1')
    const grandchild = child.items[0].children?.[0] as Extract<
      Block,
      { type: 'list' }
    >
    expect(grandchild.items[0]).toEqual({
      id: 'b1-1-1',
      text: [{ text: '손자' }],
    })
  })

  it('항목의 리치 텍스트 주석을 유지한다', () => {
    const [list] = convertBlocks([
      makeTextNode(
        'bulleted_list_item',
        [makeRichText('굵게', { bold: true })],
        {
          id: 'b1',
        }
      ),
    ]) as Extract<Block, { type: 'list' }>[]
    expect(list.items[0].text).toEqual([{ text: '굵게', bold: true }])
  })
})

describe('convertBlocks (자식·미지원·위험 주소)', () => {
  it('문단·제목에 들여쓴 자식은 바로 뒤에 같은 수준으로 이어 붙여 내용이 사라지지 않는다', () => {
    const result = convertBlocks([
      makeTextNode('paragraph', '부모 문단', {
        id: 'p',
        children: [makeTextNode('paragraph', '들여쓴 문단', { id: 'p-child' })],
      }),
      makeTextNode('heading_2', '제목', {
        id: 'h',
        children: [makeTextNode('paragraph', '제목 아래', { id: 'h-child' })],
      }),
    ])
    expect(result.map(block => block.id)).toEqual([
      'p',
      'p-child',
      'h',
      'h-child',
    ])
  })

  it('지원하지 않는 블록은 unsupported로 두고 원본 종류를 남긴다', () => {
    const result = convertBlocks([
      makeNode(
        'bookmark',
        { url: 'https://example.com', caption: [] },
        { id: 'u1' }
      ),
      makeNode('embed', { url: 'https://example.com' }, { id: 'u2' }),
      makeNode('totally_new_type', {}, { id: 'u3' }),
    ])
    expect(result).toEqual([
      { id: 'u1', type: 'unsupported', sourceType: 'bookmark' },
      { id: 'u2', type: 'unsupported', sourceType: 'embed' },
      { id: 'u3', type: 'unsupported', sourceType: 'totally_new_type' },
    ])
  })

  it('지원하지 않는 블록의 하위 내용은 변환하지 않는다 (누출 방지)', () => {
    const [block] = convertBlocks([
      makeNode(
        'toggle',
        { rich_text: [makeRichText('비공개일 수 있음')] },
        {
          id: 'toggle',
          children: [makeTextNode('paragraph', '토글 안쪽 내용')],
        }
      ),
    ])
    expect(JSON.stringify(block)).not.toContain('토글 안쪽 내용')
    expect(JSON.stringify(block)).not.toContain('비공개일 수 있음')
  })

  it('보안: javascript:·data:·ftp: 이미지는 이미지로 만들지 않고 unsupported로 둔다', () => {
    for (const url of [
      'javascript:alert(1)',
      'data:image/svg+xml,<svg onload=alert(1)>',
      'ftp://example.com/a.png',
      'not a url',
      '/relative/a.png',
    ]) {
      const [block] = convertBlocks([
        makeNode(
          'image',
          { type: 'external', external: { url }, caption: [] },
          { id: 'img' }
        ),
      ])
      // 주소가 위험하면 이미지가 아니라 미지원 블록으로 바뀐다 (주소 값은 결과에 남지 않는다)
      expect(block, url).toEqual({
        id: 'img',
        type: 'unsupported',
        sourceType: 'image(unsafe-url)',
      })
    }
  })

  it('빈 노드 목록은 빈 배열', () => {
    expect(convertBlocks([])).toEqual([])
  })
})

describe('countUnsupported', () => {
  it('미지원 블록이 없으면 빈 객체', () => {
    expect(countUnsupported([])).toEqual({})
    expect(
      countUnsupported(convertBlocks([makeTextNode('paragraph', '본문')]))
    ).toEqual({})
  })

  it('종류별로 센다', () => {
    const blocks: Block[] = [
      { id: '1', type: 'unsupported', sourceType: 'bookmark' },
      { id: '2', type: 'unsupported', sourceType: 'bookmark' },
      { id: '3', type: 'unsupported', sourceType: 'embed' },
    ]
    expect(countUnsupported(blocks)).toEqual({ bookmark: 2, embed: 1 })
  })

  it('종류가 없으면 unknown으로 센다', () => {
    expect(countUnsupported([{ id: '1', type: 'unsupported' }])).toEqual({
      unknown: 1,
    })
  })

  it('위험 주소 이미지(image(unsafe-url))도 집계한다', () => {
    const blocks = convertBlocks([
      makeNode(
        'image',
        {
          type: 'external',
          external: { url: 'javascript:alert(1)' },
          caption: [],
        },
        { id: 'img' }
      ),
    ])
    expect(countUnsupported(blocks)).toEqual({ 'image(unsafe-url)': 1 })
  })

  it('목록 항목·인용·콜아웃의 하위(중첩 포함)까지 센다', () => {
    const unsupported = (id: string, sourceType: string): Block => ({
      id,
      type: 'unsupported',
      sourceType,
    })
    const blocks: Block[] = [
      unsupported('top', 'bookmark'),
      {
        id: 'list',
        type: 'list',
        ordered: false,
        items: [
          { id: 'i1', text: [], children: [unsupported('in-list', 'embed')] },
          {
            id: 'i2',
            text: [],
            children: [
              {
                id: 'nested',
                type: 'list',
                ordered: true,
                items: [
                  {
                    id: 'n1',
                    text: [],
                    children: [unsupported('deep', 'embed')],
                  },
                ],
              },
            ],
          },
          { id: 'i3', text: [] },
        ],
      },
      {
        id: 'quote',
        type: 'quote',
        text: [],
        children: [unsupported('in-quote', 'video')],
      },
      {
        id: 'callout',
        type: 'callout',
        text: [],
        children: [unsupported('in-callout', 'bookmark')],
      },
      { id: 'quote2', type: 'quote', text: [] },
    ]
    expect(countUnsupported(blocks)).toEqual({
      bookmark: 2,
      embed: 2,
      video: 1,
    })
  })
})

describe('픽스처 본문 전체 변환 (통합)', () => {
  /** 픽스처 루트 페이지 본문을 트리로 읽어 변환한다 */
  async function convertFixtureBody(): Promise<Block[]> {
    const { nodes } = await fetchBlockTree(
      async (id, cursor) => ({
        results: cursor === undefined ? loadBlockChildren(id) : [],
        has_more: false,
        next_cursor: null,
      }),
      ROOT_PAGE_ID,
      { maxDepth: 10, maxBlocks: 10_000 }
    )
    return convertBlocks(nodes)
  }

  it('블록 종류와 순서가 기대 내부 모델과 일치한다', async () => {
    const blocks = await convertFixtureBody()

    expect(blocks.map(block => block.type)).toEqual([
      'heading', // 개요 (h1)
      'paragraph', // 주석 문단
      'heading', // 설계 (h2)
      'list', // 글머리 (중첩 3단계)
      'list', // 번호
      'list', // 할 일
      'heading', // 코드 (h3)
      'code',
      'image', // external + 캡션
      'image', // file
      'quote',
      'callout',
      'divider',
      'table',
      'unsupported', // bookmark
      'unsupported', // javascript: 이미지
    ])
  })

  it('주석이 섞인 문단: 위험 링크는 글자만 남고 안전한 링크는 유지된다', async () => {
    const [, paragraph] = await convertFixtureBody()
    expect(paragraph).toEqual({
      id: blockId(2),
      type: 'paragraph',
      text: [
        { text: '굵게', bold: true },
        { text: ' 기울임', italic: true },
        { text: ' 코드', code: true },
        { text: ' 링크', href: 'https://example.com/docs' },
        { text: ' 위험링크' },
        { text: ' 메일', href: 'mailto:hello@example.com' },
      ],
    })
  })

  it('3단계 중첩 목록·번호 목록·할 일 목록이 기대대로 변환된다', async () => {
    const blocks = await convertFixtureBody()
    expect(blocks[3]).toEqual({
      id: blockId(4),
      type: 'list',
      ordered: false,
      items: [
        {
          id: blockId(4),
          text: [{ text: '1단계' }],
          children: [
            {
              id: blockId(101),
              type: 'list',
              ordered: false,
              items: [
                {
                  id: blockId(101),
                  text: [{ text: '2단계' }],
                  children: [
                    {
                      id: blockId(102),
                      type: 'list',
                      ordered: false,
                      items: [{ id: blockId(102), text: [{ text: '3단계' }] }],
                    },
                  ],
                },
              ],
            },
          ],
        },
        { id: blockId(5), text: [{ text: '형제 항목' }] },
      ],
    })
    expect(blocks[4]).toMatchObject({
      type: 'list',
      ordered: true,
      items: [{ text: [{ text: '번호 1' }] }, { text: [{ text: '번호 2' }] }],
    })
    expect(blocks[5]).toMatchObject({
      type: 'list',
      ordered: false,
      items: [{ text: [{ text: '☑ ' }, { text: '할 일' }] }],
    })
  })

  it('코드·이미지·인용·콜아웃·표·미지원 블록이 기대대로 변환된다', async () => {
    const blocks = await convertFixtureBody()
    expect(blocks[7]).toEqual({
      id: blockId(10),
      type: 'code',
      language: 'typescript',
      code: 'const answer = 42',
    })
    expect(blocks[8]).toEqual({
      id: blockId(11),
      type: 'image',
      url: 'https://example.com/fixture/diagram.png',
      alt: '아키텍처 다이어그램',
      caption: '아키텍처 다이어그램',
    })
    expect(blocks[9]).toMatchObject({ type: 'image', alt: '' })
    expect(blocks[10]).toEqual({
      id: blockId(13),
      type: 'quote',
      text: [{ text: '인용문' }],
    })
    expect(blocks[11]).toEqual({
      id: blockId(14),
      type: 'callout',
      text: [{ text: '참고' }],
      icon: '💡',
    })
    expect(blocks[12]).toEqual({ id: blockId(15), type: 'divider' })
    expect(blocks[13]).toEqual({
      id: blockId(16),
      type: 'table',
      hasHeaderRow: true,
      hasHeaderColumn: false,
      rows: [
        [[{ text: '이름' }], [{ text: '값' }]],
        [[{ text: 'a' }], [{ text: '1' }]],
      ],
    })
    expect(blocks[14]).toEqual({
      id: blockId(17),
      type: 'unsupported',
      sourceType: 'bookmark',
    })
    expect(blocks[15]).toEqual({
      id: blockId(18),
      type: 'unsupported',
      sourceType: 'image(unsafe-url)',
    })
  })

  it('미지원 블록 집계: bookmark 1건, 위험 주소 이미지 1건', async () => {
    expect(countUnsupported(await convertFixtureBody())).toEqual({
      bookmark: 1,
      'image(unsafe-url)': 1,
    })
  })

  it('보안: 변환 결과에 노션 원본 객체의 필드가 섞여 들어가지 않는다', async () => {
    const allowedKeys = new Set([
      'id',
      'type',
      'level',
      'text',
      'ordered',
      'items',
      'language',
      'code',
      'url',
      'alt',
      'caption',
      'icon',
      'children',
      'hasHeaderRow',
      'hasHeaderColumn',
      'rows',
      'sourceType',
      'bold',
      'italic',
      'href',
    ])
    const leaked = new Set<string>()
    const visit = (value: unknown) => {
      if (Array.isArray(value)) {
        value.forEach(visit)
      } else if (value && typeof value === 'object') {
        for (const [key, child] of Object.entries(value)) {
          if (!allowedKeys.has(key)) leaked.add(key)
          visit(child)
        }
      }
    }
    visit(await convertFixtureBody())
    expect([...leaked]).toEqual([])
  })
})
