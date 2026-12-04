/**
 * 프로젝트 필터·정렬 순수 함수 (F003)
 * 서버(페이지의 searchParams 처리)와 클라이언트(FilterBar의 URL 동기화)가 함께 사용한다.
 * 노션·React에 의존하지 않는다.
 */

import { MAX_KEYWORD_LENGTH, PROJECT_STATUSES } from '@/lib/constants'
import type { Project, ProjectStatus } from '@/types/project'

/** URL 쿼리에서 읽은 원본 값 (Next.js `searchParams` 형태) */
export type RawSearchParams = Record<string, string | string[] | undefined>

/** 검증을 마친 필터 조건 */
export interface ProjectFilters {
  /** 진행 상태 (없으면 전체) */
  status?: ProjectStatus
  /** 개발언어 (여러 개면 OR 조건, 비어 있으면 전체) */
  languages: string[]
  /** 키워드 (공백 제거·길이 제한 적용, 빈 문자열이면 전체) */
  keyword: string
}

/** 쿼리 값(문자열 또는 배열)에서 첫 번째 값만 꺼낸다 */
function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

/** 쿼리 값을 배열로 통일한다 */
function toArray(value: string | string[] | undefined): string[] {
  if (value === undefined) return []
  return Array.isArray(value) ? value : [value]
}

/**
 * 문자열을 글자 수(코드 포인트) 기준으로 자른다 (이모지가 중간에서 깨지지 않게)
 * @param text - 원본 문자열
 * @param max - 최대 글자 수
 */
function truncateByCharacters(text: string, max: number): string {
  const characters = Array.from(text)
  return characters.length > max ? characters.slice(0, max).join('') : text
}

/**
 * URL 쿼리를 검증해 필터 조건으로 변환한다
 * - `status`: 허용된 진행 상태만 인정 (여러 개면 첫 번째)
 * - `lang`: 반복 파라미터와 쉼표 구분을 모두 허용, 허용된 언어만 남기고 중복 제거
 * - `q`: 앞뒤 공백 제거 후 최대 50자로 자름
 * 허용되지 않은 값은 오류 없이 무시한다.
 * @param params - 원본 쿼리
 * @param allowedLanguages - 허용할 개발언어 목록 (공개 프로젝트에서 추출한 `extractLanguageOptions` 결과)
 */
export function parseFilterParams(
  params: RawSearchParams,
  allowedLanguages: readonly string[]
): ProjectFilters {
  const rawStatus = firstValue(params.status)?.trim()
  const status = PROJECT_STATUSES.find(s => s === rawStatus)

  const languages: string[] = []
  for (const value of toArray(params.lang)) {
    for (const part of value.split(',')) {
      const name = part.trim()
      if (allowedLanguages.includes(name) && !languages.includes(name)) {
        languages.push(name)
      }
    }
  }

  const keyword = truncateByCharacters(
    (firstValue(params.q) ?? '').trim(),
    MAX_KEYWORD_LENGTH
  )

  return { status, languages, keyword }
}

/**
 * 공개 프로젝트의 개발언어에서 필터 선택지를 추출한다 (원본 불변)
 * - 공백 제거 후 빈 문자열은 제외한다.
 * - 한 프로젝트에 같은 언어가 중복돼도 1건으로 센다.
 * - 프로젝트 수 내림차순, 같으면 이름순으로 정렬한다. 0건 언어는 애초에 나오지 않는다.
 * 필터를 적용하기 전의 전체 공개 프로젝트를 넘겨야 선택지가 필터 결과에 따라 사라지지 않는다.
 * @param projects - 전체 공개 프로젝트
 */
export function extractLanguageOptions(projects: readonly Project[]): string[] {
  const counts = new Map<string, number>()
  for (const project of projects) {
    const names = new Set(
      project.languages.map(language => language.trim()).filter(Boolean)
    )
    for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1)
  }

  return [...counts.entries()]
    .sort(([nameA, a], [nameB, b]) => b - a || nameA.localeCompare(nameB, 'ko'))
    .map(([name]) => name)
}

/**
 * URLSearchParams를 `parseFilterParams` 입력 형태로 변환한다
 * @param searchParams - 브라우저의 URLSearchParams
 */
export function searchParamsToRecord(
  searchParams: URLSearchParams
): RawSearchParams {
  const record: RawSearchParams = {}
  for (const key of new Set(searchParams.keys())) {
    record[key] = searchParams.getAll(key)
  }
  return record
}

/**
 * 필터 조건을 URL 쿼리로 직렬화한다 (빈 조건은 생략)
 * @param filters - 필터 조건
 */
export function filtersToSearchParams(
  filters: ProjectFilters
): URLSearchParams {
  const params = new URLSearchParams()
  if (filters.status) params.set('status', filters.status)
  for (const language of filters.languages) params.append('lang', language)
  if (filters.keyword) params.set('q', filters.keyword)
  return params
}

/**
 * 적용 중인 필터가 하나라도 있는지 확인
 * @param filters - 필터 조건
 */
export function hasActiveFilters(filters: ProjectFilters): boolean {
  return (
    filters.status !== undefined ||
    filters.languages.length > 0 ||
    filters.keyword !== ''
  )
}

/**
 * 프로젝트 목록을 필터 조건으로 거른다
 * - 상태: 일치
 * - 개발언어: 선택한 언어 중 하나라도 포함하면 통과 (OR)
 * - 키워드: 제목·요약에 대소문자 구분 없이 포함 (정규식이 아닌 단순 문자열 포함)
 * 조건 사이는 AND로 결합한다.
 * @param projects - 대상 프로젝트
 * @param filters - 필터 조건
 */
export function filterProjects(
  projects: Project[],
  filters: ProjectFilters
): Project[] {
  const keyword = filters.keyword.normalize('NFC').toLowerCase()

  return projects.filter(project => {
    if (filters.status && project.status !== filters.status) return false

    if (
      filters.languages.length > 0 &&
      !project.languages.every(language => filters.languages.includes(language))
    ) {
      return false
    }

    if (keyword) {
      const haystack = `${project.title}\n${project.summary}`
        .normalize('NFC')
        .toLowerCase()
      if (!haystack.includes(keyword)) return false
    }

    return true
  })
}

/**
 * 프로젝트를 최근 수정일 내림차순으로 정렬한 새 배열을 반환한다 (원본 불변)
 * 날짜가 같거나 해석할 수 없으면 제목 순으로 안정적으로 정렬한다.
 * @param projects - 대상 프로젝트
 */
export function sortProjects(projects: Project[]): Project[] {
  const time = (project: Project) => {
    const value = Date.parse(project.updatedAt)
    return Number.isNaN(value) ? 0 : value
  }

  return [...projects].sort(
    (a, b) => time(b) - time(a) || a.title.localeCompare(b.title, 'ko')
  )
}
