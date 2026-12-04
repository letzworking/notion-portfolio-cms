/**
 * 노션 픽스처 무결성·안전성 검사
 * - 픽스처가 실제 변환 코드로 해석되는지 (샘플 테스트, `@/`·`@tests/` 별칭 동작 확인)
 * - 픽스처에 비공개 속성명·토큰·드라이브 경로가 섞이지 않았는지 (의도적 주입 픽스처만 예외)
 */

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  isPublishedProject,
  transformNotionToProject,
} from '@/lib/utils/notion-parser'
import {
  loadAllNotionPages,
  loadBlockChildren,
  loadBlockChildrenMap,
  loadNotionPage,
  NOTION_PAGE_FIXTURE_NAMES,
  PRIVATE_INJECTION_FIXTURE_NAME,
  PRIVATE_PROPERTY_NAMES,
  PRIVATE_SENTINEL,
  PUBLISHED_FIXTURE_NAMES,
} from '@tests/fixtures/notion'

const FIXTURE_DIR = fileURLToPath(
  new URL('../fixtures/notion', import.meta.url)
)

/** 픽스처 JSON 파일 전체 (상대 경로 → 원문) */
function readFixtureFiles(): Map<string, string> {
  const files = new Map<string, string>()
  for (const dir of ['pages', 'blocks']) {
    for (const file of readdirSync(join(FIXTURE_DIR, dir))) {
      if (!file.endsWith('.json')) continue
      files.set(
        `${dir}/${file}`,
        readFileSync(join(FIXTURE_DIR, dir, file), 'utf-8')
      )
    }
  }
  return files
}

describe('노션 픽스처 로더', () => {
  it('공개 대상 3건은 변환에 성공한다', () => {
    for (const name of PUBLISHED_FIXTURE_NAMES) {
      const page = loadNotionPage(name)
      expect(isPublishedProject(page), name).toBe(true)
      expect(transformNotionToProject(page), name).not.toBeNull()
    }
  })

  it('페이지 id는 모두 고유한 가짜 값이다', () => {
    const ids = loadAllNotionPages().map(page => page.id)
    expect(new Set(ids).size).toBe(NOTION_PAGE_FIXTURE_NAMES.length)
    for (const id of ids) expect(id).toMatch(/^aaaaaaaa-0000-4000-8000-/)
  })

  it('반환값은 복제본이라 수정해도 다른 로드에 영향이 없다', () => {
    const first = loadNotionPage('published-featured')
    first.properties = {}
    expect(
      Object.keys(loadNotionPage('published-featured').properties).length
    ).toBeGreaterThan(0)
  })

  it('픽스처에 없는 부모 id의 자식 블록은 빈 배열이다', () => {
    expect(loadBlockChildren('does-not-exist')).toEqual([])
  })

  it('본문 픽스처는 루트·3단계 중첩·표 행을 모두 담는다', () => {
    const map = loadBlockChildrenMap()
    const rootId = loadNotionPage('published-featured').id
    const root = map[rootId]
    expect(root.length).toBeGreaterThan(10)

    // 지원 블록 9종 + 미지원 블록이 모두 있다
    const types = new Set(root.map(block => block.type))
    for (const type of [
      'heading_1',
      'paragraph',
      'bulleted_list_item',
      'numbered_list_item',
      'code',
      'image',
      'quote',
      'callout',
      'divider',
      'table',
      'bookmark',
    ]) {
      expect(types.has(type as never), type).toBe(true)
    }

    // 글머리 목록: 1단계 → 2단계 → 3단계
    const level1 = root.find(block => block.type === 'bulleted_list_item')
    expect(level1?.has_children).toBe(true)
    const level2 = loadBlockChildren(level1!.id)
    expect(level2).toHaveLength(1)
    expect(level2[0].has_children).toBe(true)
    expect(loadBlockChildren(level2[0].id)).toHaveLength(1)
  })
})

describe('노션 픽스처 안전성', () => {
  const files = readFixtureFiles()
  const injectionFile = `pages/${PRIVATE_INJECTION_FIXTURE_NAME}.json`

  it('픽스처 파일을 찾는다', () => {
    expect(files.size).toBe(NOTION_PAGE_FIXTURE_NAMES.length + 1)
    expect(files.has(injectionFile)).toBe(true)
  })

  it('비공개 속성명·표식은 주입 픽스처에만 있다', () => {
    for (const [name, text] of files) {
      if (name === injectionFile) continue
      for (const property of PRIVATE_PROPERTY_NAMES) {
        expect(text, `${name}: ${property}`).not.toContain(property)
      }
      expect(text, name).not.toContain(PRIVATE_SENTINEL)
    }
  })

  it('주입 픽스처에는 비공개 속성 5종과 표식이 실제로 들어 있다', () => {
    const text = files.get(injectionFile)!
    for (const property of PRIVATE_PROPERTY_NAMES) {
      expect(text, property).toContain(property)
    }
    expect(text).toContain(PRIVATE_SENTINEL)
  })

  it('토큰 패턴(secret_·ntn_)이 없다', () => {
    for (const [name, text] of files) {
      expect(text, name).not.toMatch(/\b(secret_|ntn_)[A-Za-z0-9]{10,}/)
    }
  })

  it('드라이브·로컬 경로가 없다', () => {
    for (const [name, text] of files) {
      // JSON 원문은 역슬래시가 `\\`로 이스케이프된다
      expect(text, name).not.toMatch(/[A-Za-z]:\\/)
      expect(text, name).not.toMatch(/\/Users\/|\/home\//)
    }
  })
})
