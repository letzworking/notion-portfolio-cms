/**
 * E2E 스펙이 공유하는 픽스처 값 (스텁 서버가 돌려주는 페이지와 같다)
 *
 * 값이 픽스처와 어긋나지 않는지는 `tests/unit/e2e-support.test.ts`가 검사한다.
 * 모두 가공된 가짜 값이며 실제 노션 page id가 아니다.
 */

/** 페이지 id (노션 page id 형식) */
export const PROJECT_IDS = {
  /** 샘플 프로젝트 A: 공개·대표·완료, Python·TypeScript, GitHub 링크, 본문 있음 */
  A: 'aaaaaaaa-0000-4000-8000-000000000001',
  /** 샘플 프로젝트 B: 공개·운영중, Python, 데모 링크, 노션 file 이미지 */
  B: 'aaaaaaaa-0000-4000-8000-000000000002',
  /** 샘플 프로젝트 C: 공개·진행중, 이미지·링크·언어 없음 */
  C: 'aaaaaaaa-0000-4000-8000-000000000003',
  /** 카테고리는 AI지만 공개가 꺼진 페이지 (사이트에 나오면 안 됨) */
  PRIVATE_AI: 'aaaaaaaa-0000-4000-8000-000000000004',
  /** 공개지만 카테고리가 AI가 아닌 페이지 (사이트에 나오면 안 됨) */
  NOT_AI: 'aaaaaaaa-0000-4000-8000-000000000005',
  /** 비공개 속성이 담긴 공개 페이지 (`private-props` 시나리오에서만 존재) */
  INJECTED: 'aaaaaaaa-0000-4000-8000-000000000011',
} as const

/** 프로젝트 제목 */
export const PROJECT_TITLES = {
  A: '샘플 프로젝트 A',
  B: '샘플 프로젝트 B',
  C: '샘플 프로젝트 C',
  PRIVATE_AI: '비공개 AI 프로젝트',
  NOT_AI: 'AI 아닌 공개 프로젝트',
  INJECTED: '비공개 속성 주입 프로젝트',
} as const

/** 어떤 페이지에도 제목이 나오면 안 되는 프로젝트 제목 (비공개·AI 아님) */
export const HIDDEN_TITLES = [
  PROJECT_TITLES.PRIVATE_AI,
  PROJECT_TITLES.NOT_AI,
] as const

/** 공개 프로젝트 id를 최근 수정 순(목록 기본 정렬)으로 나열 */
export const PUBLIC_IDS_BY_RECENCY = [
  PROJECT_IDS.A,
  PROJECT_IDS.B,
  PROJECT_IDS.C,
] as const

/** 형식은 정상이지만 어떤 노션 페이지와도 맞지 않는 id */
export const UNKNOWN_ID = 'aaaaaaaa-0000-4000-8000-0000000000ff'

/** 상세 URL */
export function getDetailPath(id: string): string {
  return `/projects/${id}`
}
