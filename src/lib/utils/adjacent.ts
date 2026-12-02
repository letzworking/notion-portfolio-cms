/**
 * 상세 이전/다음 프로젝트 계산 (F004)
 * 노션·React에 의존하지 않는 순수 함수.
 */

import { sortProjects } from '@/lib/filters'
import type { Project } from '@/types/project'

/** 이전/다음 이동 대상 (없으면 null) */
export interface AdjacentProjects {
  /** 목록에서 바로 앞(더 최근에 수정된) 프로젝트 */
  previous: Project | null
  /** 목록에서 바로 뒤(더 오래전에 수정된) 프로젝트 */
  next: Project | null
}

/**
 * 목록 기본 정렬(최근 수정일 내림차순) 기준으로 인접 프로젝트를 찾는다 (원본 불변)
 * 정렬은 목록 페이지와 같은 `sortProjects`를 단일 기준으로 쓰므로 순서가 항상 일치한다.
 * 전달받은 목록은 공개 프로젝트만 담고 있으므로 공개 해제된 프로젝트는 자동으로 건너뛴다.
 * 목록에 없는 id(비공개·미존재)는 둘 다 null이다.
 * @param projects - 전체 공개 프로젝트
 * @param id - 기준 프로젝트 id
 */
export function findAdjacentProjects(
  projects: readonly Project[],
  id: string
): AdjacentProjects {
  const sorted = sortProjects([...projects])
  const index = sorted.findIndex(project => project.id === id)
  if (index < 0) return { previous: null, next: null }

  return {
    previous: sorted[index - 1] ?? null,
    next: sorted[index + 1] ?? null,
  }
}
