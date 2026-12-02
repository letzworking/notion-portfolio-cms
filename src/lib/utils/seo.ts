/**
 * SEO 메타데이터용 순수 함수 (F013)
 * 노션·React에 의존하지 않아 단독 검증할 수 있다.
 */

import type { Metadata } from 'next'
import { isNotionFileUrl } from '@/lib/image-hosts'
import type { Project } from '@/types/project'

/** 메타 description 최대 길이 (글자 수) */
export const DESCRIPTION_MAX_LENGTH = 150

/**
 * 공백을 정리하고 글자 단위로 줄인다 (이모지 등 서로게이트 쌍이 깨지지 않도록 코드포인트 기준)
 * 줄이면 끝에 `…`을 붙이며, 결과(말줄임표 포함)가 maxLength를 넘지 않는다.
 */
function truncateText(text: string, maxLength: number): string {
  const normalized = text.replace(/\s+/g, ' ').trim()
  const chars = Array.from(normalized)
  if (chars.length <= maxLength) return normalized
  return (
    chars
      .slice(0, maxLength - 1)
      .join('')
      .trimEnd() + '…'
  )
}

/**
 * 상세 description 생성: summary → highlight → 사이트 기본 설명 순으로 첫 번째 비어 있지 않은 값을 쓴다.
 * @param project - 공개 프로젝트의 허용 필드(summary, highlight)
 * @param fallback - 둘 다 비었을 때의 사이트 기본 설명
 * @param maxLength - 최대 글자 수 (기본 150)
 */
export function buildDescription(
  project: Pick<Project, 'summary' | 'highlight'>,
  fallback: string,
  maxLength: number = DESCRIPTION_MAX_LENGTH
): string {
  const candidates = [project.summary, project.highlight, fallback]
  for (const candidate of candidates) {
    const text = candidate?.replace(/\s+/g, ' ').trim()
    if (text) return truncateText(text, maxLength)
  }
  return truncateText(fallback, maxLength)
}

/**
 * 상세 OG 이미지로 쓸 URL 선택
 * 만료되지 않는 https 외부 URL만 대표 이미지로 쓰고, 노션 서명 URL·없음·비 https는 null(= 기본 OG 이미지 사용)이다.
 * 노션 `file` URL은 약 1시간 뒤 만료되어 SNS 크롤러가 캐시한 뒤 깨지기 때문이다.
 * @param coverImageUrl - 프로젝트 대표 이미지 URL
 */
export function pickOgImageUrl(coverImageUrl?: string): string | null {
  if (!coverImageUrl) return null
  try {
    if (new URL(coverImageUrl).protocol !== 'https:') return null
  } catch {
    return null
  }
  return isNotionFileUrl(coverImageUrl) ? null : coverImageUrl
}

/**
 * 기본 OG 이미지 (`src/app/opengraph-image.tsx`, 1200x630)
 * 페이지가 `openGraph`를 직접 지정하면 파일 규칙의 이미지가 병합되지 않아 명시적으로 넣는다.
 */
export const DEFAULT_OG_IMAGE = {
  url: '/opengraph-image',
  width: 1200,
  height: 630,
  type: 'image/png',
} as const

/** 페이지별 메타데이터 입력 */
interface PageMetadataInput {
  /** 페이지 제목 (루트 title.template이 붙기 전의 값) */
  title: string
  description: string
  /** canonical·og:url 경로 (metadataBase 기준 상대 경로, 예: `/projects`) */
  path: string
  /** 사이트 이름 (og:site_name) */
  siteName: string
  /** 상세는 article, 그 외 website */
  type?: 'website' | 'article'
  /** article일 때의 수정 시각 (ISO 8601) */
  modifiedTime?: string
  /** 대표 이미지 (없으면 기본 OG 이미지 파일 규칙이 적용된다) */
  image?: { url: string; alt: string }
}

/**
 * 페이지 메타데이터 생성 (title·description·canonical·openGraph·twitter를 규칙대로 채운다)
 * `openGraph`·`twitter`는 부모와 얕게 병합(최상위 키 교체)되므로 페이지마다 전체를 다시 지정한다.
 * og:title은 title.template이 적용되지 않으므로 `{title} | {siteName}` 형태로 직접 만든다.
 * @param input - 페이지별 값
 */
export function buildPageMetadata(input: PageMetadataInput): Metadata {
  const { title, description, path, siteName, type = 'website' } = input
  const fullTitle = title === siteName ? title : `${title} | ${siteName}`
  const images = [input.image ?? { ...DEFAULT_OG_IMAGE, alt: siteName }]

  return {
    // 사이트 이름 자체인 홈은 템플릿(`%s | 사이트 이름`)을 붙이지 않는다
    title: title === siteName ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: fullTitle,
      description,
      url: path,
      siteName,
      locale: 'ko_KR',
      type,
      ...(type === 'article' && input.modifiedTime
        ? { modifiedTime: input.modifiedTime }
        : {}),
      images,
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
      images,
    },
  }
}
