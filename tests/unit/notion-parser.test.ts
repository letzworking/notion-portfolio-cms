/**
 * 노션 페이지 → Project 변환 테스트 (F001, F011)
 * - 공개 조건(카테고리 AI + 공개 체크) 판정
 * - 필드 매핑, 화이트리스트(비공개 속성 차단), Zod 경계(필수 필드 누락·형식 오류)
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { logger } from '@/lib/logger'
import {
  isPublishedProject,
  transformNotionToProject,
} from '@/lib/utils/notion-parser'
import type { NotionPage } from '@/types/notion'
import type { Project } from '@/types/project'
import {
  loadNotionPage,
  PRIVATE_PROPERTY_NAMES,
  PRIVATE_SENTINEL,
  PUBLISHED_FIXTURE_NAMES,
} from '@tests/fixtures/notion'

/** Project의 모든 키 (정렬) — 화이트리스트의 기준 */
const PROJECT_KEYS = [
  'coverImageUrl',
  'featured',
  'highlight',
  'id',
  'languages',
  'links',
  'status',
  'summary',
  'techStack',
  'title',
  'updatedAt',
]

type PropertyMap = Record<string, unknown>

/** 페이지의 속성을 통째로 바꾼다 (픽스처 복제본 수정용, 형식 검사를 우회하기 위한 최소 캐스팅) */
function setProperty(page: NotionPage, name: string, value: unknown) {
  ;(page.properties as PropertyMap)[name] = value
}

const titleProp = (text: string) => ({
  id: 'title',
  type: 'title',
  title: [{ plain_text: text }],
})
const richTextProp = (text: string) => ({
  id: 'rt',
  type: 'rich_text',
  rich_text: [{ plain_text: text }],
})
const selectProp = (name: string | null) => ({
  id: 'sel',
  type: 'select',
  select: name ? { id: 'o', name, color: 'default' } : null,
})
const dateProp = (start: string | null) => ({
  id: 'dt',
  type: 'date',
  date: start ? { start, end: null, time_zone: null } : null,
})
const urlProp = (value: string | null) => ({
  id: 'url',
  type: 'url',
  url: value,
})
const checkboxProp = (value: boolean) => ({
  id: 'cb',
  type: 'checkbox',
  checkbox: value,
})
const multiSelectProp = (names: string[]) => ({
  id: 'ms',
  type: 'multi_select',
  multi_select: names.map((name, index) => ({
    id: `o${index}`,
    name,
    color: 'default',
  })),
})
const filesProp = (...files: unknown[]) => ({ id: 'f', type: 'files', files })

let warnSpy: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  warnSpy = vi.spyOn(logger, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('isPublishedProject (카테고리 AI + 공개 이중 조건)', () => {
  it('AI + 공개 → true', () => {
    expect(isPublishedProject(loadNotionPage('published-featured'))).toBe(true)
  })

  it('AI + 비공개 → false', () => {
    expect(isPublishedProject(loadNotionPage('unpublished-ai'))).toBe(false)
  })

  it('AI 아님 + 공개 → false', () => {
    expect(isPublishedProject(loadNotionPage('published-not-ai'))).toBe(false)
  })

  it('AI 아님 + 비공개 → false', () => {
    const page = loadNotionPage('published-not-ai')
    setProperty(page, '공개', checkboxProp(false))
    expect(isPublishedProject(page)).toBe(false)
  })

  it('여러 카테고리 중 AI가 포함되면 true', () => {
    const page = loadNotionPage('published-featured')
    setProperty(page, '카테고리', multiSelectProp(['기타', 'AI']))
    expect(isPublishedProject(page)).toBe(true)
  })

  it('카테고리가 비어 있으면 false', () => {
    const page = loadNotionPage('published-featured')
    setProperty(page, '카테고리', multiSelectProp([]))
    expect(isPublishedProject(page)).toBe(false)
  })

  it('속성이 아예 없어도 예외 없이 false', () => {
    const page = loadNotionPage('published-featured')
    page.properties = {}
    expect(isPublishedProject(page)).toBe(false)
  })

  it('카테고리 이름은 정확히 일치해야 한다 (ai, AI 프로젝트는 불일치)', () => {
    for (const name of ['ai', 'AI 프로젝트', ' AI']) {
      const page = loadNotionPage('published-featured')
      setProperty(page, '카테고리', multiSelectProp([name]))
      // multi_select 이름은 공백을 다듬으므로 ' AI'는 'AI'가 된다
      expect(isPublishedProject(page), name).toBe(name === ' AI')
    }
  })
})

describe('transformNotionToProject: 필드 매핑', () => {
  it('대표·외부 이미지·GitHub 링크가 있는 프로젝트를 그대로 변환한다', () => {
    expect(
      transformNotionToProject(loadNotionPage('published-featured'))
    ).toEqual<Project>({
      id: 'aaaaaaaa-0000-4000-8000-000000000001',
      title: '샘플 프로젝트 A',
      summary: '공개 대상 기본 프로젝트 (대표, 외부 이미지, GitHub 링크)',
      languages: ['TypeScript', 'Python'],
      techStack: ['Claude API', 'Next.js', 'Zod'],
      status: '완료',
      coverImageUrl: 'https://example.com/fixture/cover-a.png',
      links: [{ label: 'GitHub', url: 'https://github.com/example/sample-a' }],
      highlight: '처리 시간 50% 단축',
      featured: true,
      updatedAt: '2026-11-20T00:00:00.000Z',
    })
  })

  it('노션 file 이미지·데모 링크·최근 수정일 없음 → last_edited_time으로 대체', () => {
    expect(
      transformNotionToProject(loadNotionPage('published-file-image'))
    ).toEqual<Project>({
      id: 'aaaaaaaa-0000-4000-8000-000000000002',
      title: '샘플 프로젝트 B',
      summary:
        '노션 file 이미지(만료형 URL)와 데모 링크, 최근 수정일 비어 있음',
      languages: ['Python'],
      techStack: ['FastAPI'],
      status: '운영중',
      coverImageUrl:
        'https://prod-files-secure.s3.us-west-2.amazonaws.com/fixture/cover-b.png?X-Amz-Signature=FIXTURE',
      links: [
        { label: '사이트 방문', url: 'https://demo.example.com/sample-b' },
      ],
      featured: false,
      updatedAt: '2026-11-10T00:00:00.000Z',
    })
  })

  it('이미지·링크·언어·기술 스택이 모두 비어도 변환된다 (빈 배열, 값 없음)', () => {
    const project = transformNotionToProject(
      loadNotionPage('published-no-cover')
    )
    expect(project).toEqual<Project>({
      id: 'aaaaaaaa-0000-4000-8000-000000000003',
      title: '샘플 프로젝트 C',
      summary: '이미지·링크·언어·기술 스택이 모두 비어 있는 프로젝트',
      languages: [],
      techStack: [],
      status: '진행중',
      links: [],
      featured: false,
      updatedAt: '2026-10-30T00:00:00.000Z',
    })
    expect(project?.coverImageUrl).toBeUndefined()
    expect(project?.highlight).toBeUndefined()
  })

  it('대표 이미지 속성이 비어 있으면 페이지 커버로 대체한다', () => {
    expect(
      transformNotionToProject(loadNotionPage('cover-fallback'))?.coverImageUrl
    ).toBe('https://example.com/fixture/page-cover.png')
  })

  it('대표 이미지 속성이 있으면 페이지 커버보다 우선한다', () => {
    const page = loadNotionPage('cover-fallback')
    setProperty(
      page,
      '대표 이미지',
      filesProp({
        name: 'x',
        type: 'external',
        external: { url: 'https://example.com/prop.png' },
      })
    )
    expect(transformNotionToProject(page)?.coverImageUrl).toBe(
      'https://example.com/prop.png'
    )
  })

  it('속성도 커버도 없으면 이미지 없음', () => {
    const page = loadNotionPage('cover-fallback')
    page.cover = null
    expect(transformNotionToProject(page)?.coverImageUrl).toBeUndefined()
  })

  it('최근 수정일 속성이 있으면 그 값을 쓰고, 시간대가 있으면 UTC로 맞춘다', () => {
    const page = loadNotionPage('published-featured')
    setProperty(page, '최근 수정일', dateProp('2026-11-20T09:30:00+09:00'))
    expect(transformNotionToProject(page)?.updatedAt).toBe(
      '2026-11-20T00:30:00.000Z'
    )
  })

  it('텍스트 앞뒤 공백은 제거한다', () => {
    const page = loadNotionPage('published-featured')
    setProperty(page, '프로젝트명', titleProp('  공백 제목  '))
    setProperty(page, '내용', richTextProp('\n 요약 \n'))
    const project = transformNotionToProject(page)
    expect(project?.title).toBe('공백 제목')
    expect(project?.summary).toBe('요약')
  })

  it('이모지·특수문자·매우 긴 제목도 그대로 유지한다', () => {
    const page = loadNotionPage('published-featured')
    const longTitle = `🚀 한글 & <특수> "문자" ${'가'.repeat(2000)}`
    setProperty(page, '프로젝트명', titleProp(longTitle))
    expect(transformNotionToProject(page)?.title).toBe(longTitle)
  })

  it('빈 문자열 핵심 성과는 값 없음으로 취급한다', () => {
    const page = loadNotionPage('published-featured')
    setProperty(page, '핵심 성과', richTextProp('   '))
    expect(transformNotionToProject(page)?.highlight).toBeUndefined()
  })

  it('multi_select 이름의 공백은 다듬고 빈 이름은 버린다', () => {
    const page = loadNotionPage('published-featured')
    setProperty(page, '개발언어', multiSelectProp([' Python ', '  ']))
    expect(transformNotionToProject(page)?.languages).toEqual(['Python'])
  })

  it('링크 라벨: github.com과 하위 도메인은 GitHub, 그 밖은 사이트 방문', () => {
    const cases: Array<[string, string]> = [
      ['https://github.com/a/b', 'GitHub'],
      ['https://gist.github.com/a/b', 'GitHub'],
      ['https://notgithub.com/a/b', '사이트 방문'],
      ['https://github.com.evil.example/a', '사이트 방문'],
      ['http://demo.example.com', '사이트 방문'],
    ]
    for (const [url, label] of cases) {
      const page = loadNotionPage('published-featured')
      setProperty(page, '링크', urlProp(url))
      expect(transformNotionToProject(page)?.links, url).toEqual([
        { label, url },
      ])
    }
  })

  it('링크 주소 앞뒤 공백은 제거한다', () => {
    const page = loadNotionPage('published-featured')
    setProperty(page, '링크', urlProp('  https://example.com/a  '))
    expect(transformNotionToProject(page)?.links).toEqual([
      { label: '사이트 방문', url: 'https://example.com/a' },
    ])
  })
})

describe('transformNotionToProject: 화이트리스트 (F011)', () => {
  it('결과 키는 Project 필드를 벗어나지 않는다 (모든 필드가 있으면 정확히 일치)', () => {
    const full = transformNotionToProject(loadNotionPage('published-featured'))
    expect(Object.keys(full!).sort()).toEqual(PROJECT_KEYS)

    for (const name of PUBLISHED_FIXTURE_NAMES) {
      const project = transformNotionToProject(loadNotionPage(name))
      for (const key of Object.keys(project!)) {
        expect(PROJECT_KEYS, `${name}: ${key}`).toContain(key)
      }
    }
  })

  it('비공개 속성이 주입된 페이지에서도 결과에 비공개 속성명·값이 0건이다', () => {
    const project = transformNotionToProject(
      loadNotionPage('private-props-injected')
    )
    expect(project).not.toBeNull()

    const json = JSON.stringify(project)
    for (const name of PRIVATE_PROPERTY_NAMES) {
      expect(json, name).not.toContain(name)
    }
    expect(json).not.toContain(PRIVATE_SENTINEL)
    for (const key of Object.keys(project!)) {
      expect(PROJECT_KEYS).toContain(key)
    }
  })

  it('비공개 속성을 지운 페이지와 결과가 완전히 같다 (읽지 않는다는 증거)', () => {
    const injected = loadNotionPage('private-props-injected')
    const stripped = loadNotionPage('private-props-injected')
    for (const name of PRIVATE_PROPERTY_NAMES) {
      delete (stripped.properties as PropertyMap)[name]
    }
    expect(transformNotionToProject(injected)).toEqual(
      transformNotionToProject(stripped)
    )
  })

  it('허용 목록에 없는 새 속성이 추가돼도 결과는 같다', () => {
    const page = loadNotionPage('published-featured')
    setProperty(page, '새 속성', richTextProp('NEW-PROPERTY-VALUE'))
    const project = transformNotionToProject(page)
    expect(JSON.stringify(project)).not.toContain('NEW-PROPERTY-VALUE')
    expect(project).toEqual(
      transformNotionToProject(loadNotionPage('published-featured'))
    )
  })
})

describe('transformNotionToProject: 필수 필드·형식 경계 (Zod)', () => {
  it('프로젝트명이 비어 있으면 null + 경고(필드 경로만 기록)', () => {
    expect(
      transformNotionToProject(loadNotionPage('invalid-missing-title'))
    ).toBeNull()
    expect(warnSpy).toHaveBeenCalledWith('프로젝트 변환 실패: 건너뜀', {
      pageId: 'aaaaaaaa-0000-4000-8000-000000000006',
      fields: ['title'],
    })
  })

  it('프로젝트명이 공백뿐이어도 null', () => {
    const page = loadNotionPage('published-featured')
    setProperty(page, '프로젝트명', titleProp('   \n  '))
    expect(transformNotionToProject(page)).toBeNull()
  })

  it('진행 상태가 비어 있으면 null + 경고', () => {
    expect(
      transformNotionToProject(loadNotionPage('invalid-missing-status'))
    ).toBeNull()
    expect(warnSpy).toHaveBeenCalledWith('프로젝트 변환 실패: 건너뜀', {
      pageId: 'aaaaaaaa-0000-4000-8000-000000000007',
      fields: ['status'],
    })
  })

  it('필수 필드가 모두 없으면 문제 필드를 모두 기록한다', () => {
    const page = loadNotionPage('published-featured')
    setProperty(page, '프로젝트명', titleProp(''))
    setProperty(page, '진행 상태', selectProp(null))
    expect(transformNotionToProject(page)).toBeNull()
    const [, context] = warnSpy.mock.calls.at(-1)!
    expect((context as { fields: string[] }).fields.sort()).toEqual([
      'status',
      'title',
    ])
  })

  it('알 수 없는 진행 상태는 항목을 유지하고 검토중으로 표시하며 경고한다', () => {
    const project = transformNotionToProject(loadNotionPage('unknown-status'))
    expect(project?.status).toBe('검토중')
    expect(warnSpy).toHaveBeenCalledWith(
      '알 수 없는 진행 상태: 검토중으로 표시',
      {
        pageId: 'aaaaaaaa-0000-4000-8000-000000000008',
        status: '보관',
      }
    )
  })

  it('허용된 진행 상태 6종은 그대로 통과한다', () => {
    for (const status of [
      '진행중',
      '완료',
      '운영중',
      '검토중',
      '보류',
      '중단',
    ]) {
      const page = loadNotionPage('published-featured')
      setProperty(page, '진행 상태', selectProp(status))
      expect(transformNotionToProject(page)?.status, status).toBe(status)
    }
    expect(warnSpy).not.toHaveBeenCalled()
  })

  it('진행 상태 속성이 select가 아니면(타입 변경) 필수 필드 누락으로 건너뛴다', () => {
    const page = loadNotionPage('published-featured')
    setProperty(page, '진행 상태', richTextProp('완료'))
    expect(transformNotionToProject(page)).toBeNull()
  })

  it('최근 수정일과 last_edited_time이 모두 해석 불가이면 null', () => {
    const page = loadNotionPage('published-featured')
    setProperty(page, '최근 수정일', dateProp('not-a-date'))
    page.last_edited_time = 'garbage'
    expect(transformNotionToProject(page)).toBeNull()
    const [, context] = warnSpy.mock.calls.at(-1)!
    expect((context as { fields: string[] }).fields).toEqual(['updatedAt'])
  })

  it('최근 수정일이 해석 불가이면 last_edited_time으로 대체한다', () => {
    const page = loadNotionPage('published-featured')
    setProperty(page, '최근 수정일', dateProp('not-a-date'))
    page.last_edited_time = '2026-01-02T03:04:05.000Z'
    expect(transformNotionToProject(page)?.updatedAt).toBe(
      '2026-01-02T03:04:05.000Z'
    )
  })

  it('위험한 이미지·링크 주소는 무시하고 항목은 유지한다 (경고 2건)', () => {
    const project = transformNotionToProject(
      loadNotionPage('unsafe-link-and-image')
    )
    expect(project).not.toBeNull()
    expect(project?.coverImageUrl).toBeUndefined()
    expect(project?.links).toEqual([])
    expect(warnSpy).toHaveBeenCalledWith(
      '안전하지 않은 대표 이미지 주소: 무시',
      {
        pageId: 'aaaaaaaa-0000-4000-8000-000000000009',
      }
    )
    expect(warnSpy).toHaveBeenCalledWith('안전하지 않은 링크 주소: 무시', {
      pageId: 'aaaaaaaa-0000-4000-8000-000000000009',
    })
  })

  it('http·https 외 프로토콜(ftp, data)은 이미지·링크로 쓰지 않는다', () => {
    const page = loadNotionPage('published-featured')
    setProperty(
      page,
      '대표 이미지',
      filesProp({
        name: 'x',
        type: 'external',
        external: { url: 'data:image/png;base64,AAAA' },
      })
    )
    setProperty(page, '링크', urlProp('ftp://example.com/file'))
    const project = transformNotionToProject(page)
    expect(project?.coverImageUrl).toBeUndefined()
    expect(project?.links).toEqual([])
  })

  it('URL로 해석할 수 없는 이미지 주소는 무시한다', () => {
    const page = loadNotionPage('published-featured')
    setProperty(
      page,
      '대표 이미지',
      filesProp({
        name: 'x',
        type: 'external',
        external: { url: 'not a url' },
      })
    )
    expect(transformNotionToProject(page)?.coverImageUrl).toBeUndefined()
    expect(warnSpy).toHaveBeenCalledWith(
      '안전하지 않은 대표 이미지 주소: 무시',
      { pageId: 'aaaaaaaa-0000-4000-8000-000000000001' }
    )
  })

  it('내용 속성의 타입이 바뀌면(텍스트가 아님) 빈 요약으로 처리하고 항목은 유지한다', () => {
    const page = loadNotionPage('published-featured')
    setProperty(page, '내용', selectProp('요약'))
    const project = transformNotionToProject(page)
    expect(project).not.toBeNull()
    expect(project?.summary).toBe('')
  })

  it('선택 필드(개발언어·기술 스택·링크)의 타입이 바뀌면 해당 필드만 비운다', () => {
    const page = loadNotionPage('published-featured')
    setProperty(page, '개발언어', selectProp('Python'))
    setProperty(page, '기술 스택', richTextProp('Next.js'))
    setProperty(page, '링크', richTextProp('https://example.com'))
    const project = transformNotionToProject(page)
    expect(project?.title).toBe('샘플 프로젝트 A')
    expect(project?.languages).toEqual([])
    expect(project?.techStack).toEqual([])
    expect(project?.links).toEqual([])
  })

  it('경고 로그에는 값이 아니라 식별자·필드명만 담긴다', () => {
    transformNotionToProject(loadNotionPage('invalid-missing-title'))
    transformNotionToProject(loadNotionPage('unsafe-link-and-image'))
    const logged = JSON.stringify(warnSpy.mock.calls)
    expect(logged).not.toContain('javascript:')
    expect(logged).not.toContain('위험한 주소 프로젝트')
  })
})
