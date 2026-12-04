/**
 * 테스트용 Project 팩토리
 * 필드를 일부만 덮어써서 필터·정렬·인접·대표 테스트의 입력 데이터를 짧게 만든다.
 */

import type { Project } from '@/types/project'

/** 기본값을 채운 Project를 만든다 (overrides로 필요한 필드만 바꾼다) */
export function makeProject(overrides: Partial<Project> = {}): Project {
  return {
    id: 'project-default',
    title: '기본 프로젝트',
    summary: '기본 요약',
    languages: [],
    techStack: [],
    status: '완료',
    links: [],
    featured: false,
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

/** id 목록만 뽑는다 (순서 비교용) */
export function getProjectIds(projects: readonly Project[]): string[] {
  return projects.map(project => project.id)
}
