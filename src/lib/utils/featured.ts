/**
 * 홈 대표 프로젝트 선정 규칙 (F005)
 * 노션과 무관한 순수 함수라 가짜 데이터로 단독 검증할 수 있다.
 */

import type { Project } from '@/types/project'

/**
 * 대표 프로젝트를 고른다
 * - `대표`(featured)가 하나라도 있으면 대표만, 없으면 전체에서 고른다
 * - 최근 수정일 내림차순으로 정렬한 뒤 `limit`건까지만 자른다 (입력 배열은 바꾸지 않는다)
 * @param projects - 공개 프로젝트 목록 (정렬 여부 무관)
 * @param limit - 최대 건수
 */
export function pickFeaturedProjects(
  projects: Project[],
  limit: number
): Project[] {
  const sorted = [...projects].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  )
  const featured = sorted.filter(project => project.featured)
  return (featured.length > 0 ? featured : sorted).slice(0, Math.max(0, limit))
}
