/**
 * 상세 이전/다음 계산(F004)과 홈 대표 프로젝트 선정(F005) 테스트
 */

import { describe, expect, it } from 'vitest'
import { sortProjects } from '@/lib/filters'
import { findAdjacentProjects } from '@/lib/utils/adjacent'
import { pickFeaturedProjects } from '@/lib/utils/featured'
import { getProjectIds, makeProject } from '@tests/helpers/project-factory'

/** 수정일이 서로 다른 프로젝트 4건 (최신순: d → c → b → a) */
function makeDistinctProjects() {
  return [
    makeProject({ id: 'a', title: 'A', updatedAt: '2026-01-01T00:00:00.000Z' }),
    makeProject({ id: 'b', title: 'B', updatedAt: '2026-02-01T00:00:00.000Z' }),
    makeProject({ id: 'c', title: 'C', updatedAt: '2026-03-01T00:00:00.000Z' }),
    makeProject({ id: 'd', title: 'D', updatedAt: '2026-04-01T00:00:00.000Z' }),
  ]
}

describe('findAdjacentProjects', () => {
  it('중간 프로젝트: 이전은 더 최근, 다음은 더 오래된 프로젝트', () => {
    const result = findAdjacentProjects(makeDistinctProjects(), 'b')
    expect(result.previous?.id).toBe('c')
    expect(result.next?.id).toBe('a')
  })

  it('가장 최근 프로젝트는 이전이 없고, 가장 오래된 프로젝트는 다음이 없다', () => {
    const projects = makeDistinctProjects()
    expect(findAdjacentProjects(projects, 'd')).toMatchObject({
      previous: null,
      next: { id: 'c' },
    })
    expect(findAdjacentProjects(projects, 'a')).toMatchObject({
      previous: { id: 'b' },
      next: null,
    })
  })

  it('프로젝트가 1건이면 이전·다음 모두 없다', () => {
    const only = makeProject({ id: 'only' })
    expect(findAdjacentProjects([only], 'only')).toEqual({
      previous: null,
      next: null,
    })
  })

  it('목록에 없는 id(비공개·미존재)·빈 목록은 둘 다 null', () => {
    expect(findAdjacentProjects(makeDistinctProjects(), 'zzz')).toEqual({
      previous: null,
      next: null,
    })
    expect(findAdjacentProjects([], 'a')).toEqual({
      previous: null,
      next: null,
    })
  })

  it('입력 순서와 무관하고 원본을 바꾸지 않는다', () => {
    const shuffled = Object.freeze([
      makeProject({ id: 'b', updatedAt: '2026-02-01T00:00:00.000Z' }),
      makeProject({ id: 'd', updatedAt: '2026-04-01T00:00:00.000Z' }),
      makeProject({ id: 'a', updatedAt: '2026-01-01T00:00:00.000Z' }),
      makeProject({ id: 'c', updatedAt: '2026-03-01T00:00:00.000Z' }),
    ])
    const result = findAdjacentProjects(shuffled, 'c')
    expect(result.previous?.id).toBe('d')
    expect(result.next?.id).toBe('b')
    expect(getProjectIds(shuffled)).toEqual(['b', 'd', 'a', 'c'])
  })

  it('공개 해제된 프로젝트가 목록에서 빠지면 그 자리를 건너뛴다', () => {
    const projects = makeDistinctProjects().filter(p => p.id !== 'b')
    const result = findAdjacentProjects(projects, 'c')
    expect(result.next?.id).toBe('a')
    expect(findAdjacentProjects(projects, 'a').previous?.id).toBe('c')
  })

  it('수정일이 같으면 목록 정렬과 같은 기준(제목 순)으로 이웃을 정한다', () => {
    const same = '2026-05-01T00:00:00.000Z'
    const projects = [
      makeProject({ id: 'x', title: '다', updatedAt: same }),
      makeProject({ id: 'y', title: '가', updatedAt: same }),
      makeProject({ id: 'z', title: '나', updatedAt: same }),
    ]
    // 정렬 결과: y(가) → z(나) → x(다)
    expect(findAdjacentProjects(projects, 'z')).toMatchObject({
      previous: { id: 'y' },
      next: { id: 'x' },
    })
  })

  it('이전/다음을 끝까지 따라가면 목록 페이지의 정렬(sortProjects)과 순서가 같다', () => {
    const projects = [
      makeProject({
        id: 'p1',
        title: '나',
        updatedAt: '2026-01-01T00:00:00.000Z',
      }),
      makeProject({
        id: 'p2',
        title: '가',
        updatedAt: '2026-01-01T00:00:00.000Z',
      }),
      makeProject({
        id: 'p3',
        title: '다',
        updatedAt: '2026-03-01T00:00:00.000Z',
      }),
      makeProject({ id: 'p4', title: '라', updatedAt: 'invalid' }),
      makeProject({
        id: 'p5',
        title: '마',
        updatedAt: '2025-12-01T00:00:00.000Z',
      }),
    ]
    const expected = getProjectIds(sortProjects(projects))

    const walked: string[] = [expected[0]]
    let current = findAdjacentProjects(projects, expected[0])
    while (current.next) {
      walked.push(current.next.id)
      current = findAdjacentProjects(projects, current.next.id)
    }
    expect(walked).toEqual(expected)
  })
})

describe('pickFeaturedProjects', () => {
  it('대표가 있으면 대표만, 최근 수정일 내림차순으로 고른다', () => {
    const projects = [
      makeProject({
        id: 'a',
        featured: true,
        updatedAt: '2026-01-01T00:00:00.000Z',
      }),
      makeProject({
        id: 'b',
        featured: false,
        updatedAt: '2026-09-01T00:00:00.000Z',
      }),
      makeProject({
        id: 'c',
        featured: true,
        updatedAt: '2026-05-01T00:00:00.000Z',
      }),
    ]
    expect(getProjectIds(pickFeaturedProjects(projects, 6))).toEqual(['c', 'a'])
  })

  it('대표가 limit보다 많으면 가장 최근 N건만', () => {
    const projects = [
      makeProject({
        id: 'a',
        featured: true,
        updatedAt: '2026-01-01T00:00:00.000Z',
      }),
      makeProject({
        id: 'b',
        featured: true,
        updatedAt: '2026-02-01T00:00:00.000Z',
      }),
      makeProject({
        id: 'c',
        featured: true,
        updatedAt: '2026-03-01T00:00:00.000Z',
      }),
      makeProject({
        id: 'd',
        featured: true,
        updatedAt: '2026-04-01T00:00:00.000Z',
      }),
    ]
    expect(getProjectIds(pickFeaturedProjects(projects, 2))).toEqual(['d', 'c'])
  })

  it('대표가 0건이면 전체에서 최근 N건으로 대체한다', () => {
    const projects = [
      makeProject({ id: 'a', updatedAt: '2026-01-01T00:00:00.000Z' }),
      makeProject({ id: 'b', updatedAt: '2026-03-01T00:00:00.000Z' }),
      makeProject({ id: 'c', updatedAt: '2026-02-01T00:00:00.000Z' }),
    ]
    expect(getProjectIds(pickFeaturedProjects(projects, 2))).toEqual(['b', 'c'])
    expect(getProjectIds(pickFeaturedProjects(projects, 10))).toEqual([
      'b',
      'c',
      'a',
    ])
  })

  it('limit이 0 이하이면 빈 배열, 프로젝트가 없어도 예외 없음', () => {
    const projects = [makeProject({ id: 'a', featured: true })]
    expect(pickFeaturedProjects(projects, 0)).toEqual([])
    expect(pickFeaturedProjects(projects, -3)).toEqual([])
    expect(pickFeaturedProjects([], 6)).toEqual([])
  })

  it('입력 배열을 바꾸지 않는다', () => {
    const projects = Object.freeze([
      makeProject({ id: 'a', updatedAt: '2026-01-01T00:00:00.000Z' }),
      makeProject({ id: 'b', updatedAt: '2026-02-01T00:00:00.000Z' }),
    ])
    expect(() => pickFeaturedProjects([...projects], 1)).not.toThrow()
    expect(getProjectIds(projects)).toEqual(['a', 'b'])
  })

  it('수정일이 같으면 입력 순서를 유지한다 (안정 정렬)', () => {
    const same = '2026-05-01T00:00:00.000Z'
    const projects = [
      makeProject({ id: 'first', featured: true, updatedAt: same }),
      makeProject({ id: 'second', featured: true, updatedAt: same }),
      makeProject({ id: 'third', featured: true, updatedAt: same }),
    ]
    expect(getProjectIds(pickFeaturedProjects(projects, 3))).toEqual([
      'first',
      'second',
      'third',
    ])
  })
})
