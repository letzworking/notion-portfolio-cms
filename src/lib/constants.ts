/**
 * 애플리케이션 전역 상수 정의
 * 노션 속성명은 스키마 변경에 대응하기 위해 상수로 관리한다.
 */

import type { ProjectStatus } from '@/types/project'

/** 노션 '포트폴리오 프로젝트' DB 속성명 (공개 허용 필드만 정의 = 화이트리스트) */
export const NOTION_PROPS = {
  TITLE: '프로젝트명',
  SUMMARY: '비고',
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

/** 홈에 표시할 대표 프로젝트 최대 건수 */
export const FEATURED_PROJECT_LIMIT = 6

/** 키워드 검색 최대 길이 (글자 수) */
export const MAX_KEYWORD_LENGTH = 50

/** 키워드 입력 후 URL에 반영하기까지의 디바운스 시간 (ms) */
export const KEYWORD_DEBOUNCE_MS = 300

/** 캐시 재검증 주기(초) */
export const REVALIDATE_SECONDS = 300

/** 온디맨드 재검증 API의 시크릿 헤더 이름 (쿼리 문자열로는 받지 않는다) */
export const REVALIDATE_HEADER = 'x-revalidate-secret'

/** 재검증 요청 본문 최대 크기 (바이트) */
export const REVALIDATE_MAX_BODY_BYTES = 1024

/**
 * 재검증 API rate limit
 * - 클라이언트별 상한: 분당 10회
 * - 전역 상한: `x-forwarded-for` 위조로 클라이언트별 제한을 우회하는 것을 막는 안전망
 * 인메모리 방식이라 서버리스에서는 인스턴스마다 따로 센다.
 */
export const REVALIDATE_RATE_LIMIT = {
  limit: 10,
  windowMs: 60_000,
  globalLimit: 60,
} as const

/**
 * 캐시 태그 (온디맨드 재검증 단위)
 * - PROJECTS: 프로젝트 목록 (DB 속성 변경)
 * - project(id): 특정 프로젝트의 본문 블록 (노션 페이지 본문 변경)
 */
export const CACHE_TAGS = {
  PROJECTS: 'projects',
  project: (id: string) => `project:${id}`,
} as const

/** 캐시 키 구분자 (unstable_cache keyParts) */
export const CACHE_KEYS = {
  PROJECTS: 'projects',
  BLOCKS: 'project-blocks',
} as const

/** 본문 블록 재귀 조회의 최대 깊이 (표 행·중첩 목록 등, 초과하면 그 아래는 생략) */
export const MAX_BLOCK_DEPTH = 5

/** 프로젝트 하나당 조회할 본문 블록의 최대 개수 (초과분은 생략, 노션 호출 폭주 방지) */
export const MAX_BLOCK_COUNT = 1000

/** 노션 API 동시 호출 상한 (노션 평균 3 req/s 제한 대응) */
export const NOTION_MAX_CONCURRENCY = 3

/** 에러 메시지 상수 */
export const ERROR_MESSAGES = {
  PROJECT_NOT_FOUND: '프로젝트를 찾을 수 없습니다.',
  NOTION_API_ERROR: 'Notion API 연결 오류가 발생했습니다.',
  INVALID_PROJECT_DATA: '유효하지 않은 프로젝트 데이터입니다.',
} as const
