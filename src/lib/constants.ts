/**
 * 애플리케이션 전역 상수 정의
 * 노션 속성명은 스키마 변경에 대응하기 위해 상수로 관리한다.
 */

import type { ProjectStatus } from '@/types/project'

/** 노션 '개발 프로젝트' DB 속성명 (공개 허용 필드만 정의 = 화이트리스트) */
export const NOTION_PROPS = {
  TITLE: '프로젝트명',
  SUMMARY: '내용',
  LANGUAGES: '개발언어',
  STATUS: '진행 상태',
  UPDATED_AT: '최근 수정일',
  CATEGORY: '카테고리',
  PUBLISHED: '공개',
  FEATURED: '대표',
  COVER: '대표 이미지',
  LINK: '링크',
  TECH_STACK: '기술 스택',
  HIGHLIGHT: '핵심 성과',
} as const

/** 포트폴리오 노출 대상 카테고리 */
export const PORTFOLIO_CATEGORY = 'AI'

/** 진행 상태 목록 */
export const PROJECT_STATUSES: readonly ProjectStatus[] = [
  '진행중',
  '완료',
  '운영중',
  '검토중',
  '보류',
  '중단',
]

/** 캐시 재검증 주기(초) */
export const REVALIDATE_SECONDS = 300

/** 캐시 태그 */
export const CACHE_TAGS = {
  PROJECTS: 'projects',
} as const

/** 에러 메시지 상수 */
export const ERROR_MESSAGES = {
  PROJECT_NOT_FOUND: '프로젝트를 찾을 수 없습니다.',
  NOTION_API_ERROR: 'Notion API 연결 오류가 발생했습니다.',
  INVALID_PROJECT_DATA: '유효하지 않은 프로젝트 데이터입니다.',
} as const
