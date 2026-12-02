/**
 * 포트폴리오 프로젝트 도메인 타입
 * 노션 '포트폴리오 프로젝트' DB를 화이트리스트 방식으로 변환한 공개용 모델
 */

export type ProjectStatus =
  | '진행중'
  | '완료'
  | '운영중'
  | '검토중'
  | '보류'
  | '중단'

export interface Project {
  /** 노션 page id */
  id: string
  title: string
  summary: string
  languages: string[]
  techStack: string[]
  status: ProjectStatus
  coverImageUrl?: string
  links: { label: string; url: string }[]
  /** 핵심 성과 */
  highlight?: string
  featured: boolean
  /** ISO 8601 */
  updatedAt: string
}
