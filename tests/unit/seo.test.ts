/**
 * SEO 메타데이터 순수 함수 테스트 (F013)
 * description 생성, OG 이미지 선택, 페이지 메타데이터 구성.
 */

import { describe, expect, it } from 'vitest'
import {
  buildDescription,
  buildPageMetadata,
  DEFAULT_OG_IMAGE,
  DESCRIPTION_MAX_LENGTH,
  pickOgImageUrl,
} from '@/lib/utils/seo'

const FALLBACK = '사이트 기본 설명'

describe('buildDescription', () => {
  it('summary를 우선 사용한다', () => {
    expect(
      buildDescription({ summary: '요약', highlight: '성과' }, FALLBACK)
    ).toBe('요약')
  })

  it('summary가 비면 highlight, 둘 다 비면 기본 설명', () => {
    expect(buildDescription({ summary: '', highlight: '성과' }, FALLBACK)).toBe(
      '성과'
    )
    expect(
      buildDescription({ summary: '', highlight: undefined }, FALLBACK)
    ).toBe(FALLBACK)
  })

  it('공백뿐인 값은 빈 값으로 본다', () => {
    expect(
      buildDescription({ summary: '  \n\t ', highlight: ' ' }, FALLBACK)
    ).toBe(FALLBACK)
  })

  it('연속 공백·줄바꿈은 한 칸으로 정리한다', () => {
    expect(
      buildDescription(
        { summary: ' 첫째\n\n  둘째\t셋째 ', highlight: undefined },
        FALLBACK
      )
    ).toBe('첫째 둘째 셋째')
  })

  it('기본 최대 길이는 150자', () => {
    expect(DESCRIPTION_MAX_LENGTH).toBe(150)
  })

  it('150자 이하는 그대로, 151자부터 말줄임표 포함 150자로 줄인다', () => {
    const exact = 'a'.repeat(150)
    expect(
      buildDescription({ summary: exact, highlight: undefined }, FALLBACK)
    ).toBe(exact)

    const over = buildDescription(
      { summary: 'a'.repeat(151), highlight: undefined },
      FALLBACK
    )
    expect(Array.from(over)).toHaveLength(150)
    expect(over.endsWith('…')).toBe(true)
    expect(over).toBe(`${'a'.repeat(149)}…`)
  })

  it('이모지(서로게이트 쌍)를 중간에서 자르지 않는다', () => {
    const over = buildDescription(
      { summary: '😀'.repeat(200), highlight: undefined },
      FALLBACK
    )
    const chars = Array.from(over)
    expect(chars).toHaveLength(150)
    expect(chars.slice(0, 149).every(char => char === '😀')).toBe(true)
    expect(chars[149]).toBe('…')
  })

  it('자른 끝의 공백은 말줄임표 앞에서 제거한다', () => {
    const text = `${'a'.repeat(148)} ${'b'.repeat(10)}`
    expect(
      buildDescription({ summary: text, highlight: undefined }, FALLBACK, 150)
    ).toBe(`${'a'.repeat(148)}…`)
  })

  it('최대 길이를 직접 지정할 수 있다', () => {
    expect(
      buildDescription(
        { summary: '가나다라마바사', highlight: undefined },
        FALLBACK,
        5
      )
    ).toBe('가나다라…')
  })

  it('기본 설명도 길면 줄인다', () => {
    const result = buildDescription(
      { summary: '', highlight: undefined },
      'x'.repeat(300)
    )
    expect(Array.from(result)).toHaveLength(150)
    expect(result.endsWith('…')).toBe(true)
  })

  it('기본 설명이 비어 있고 값도 없으면 빈 문자열 (예외 없음)', () => {
    expect(buildDescription({ summary: '', highlight: undefined }, '')).toBe('')
  })
})

describe('pickOgImageUrl (만료되지 않는 https 주소만 사용)', () => {
  it('외부 https 주소는 그대로 쓴다', () => {
    expect(pickOgImageUrl('https://example.com/cover.png')).toBe(
      'https://example.com/cover.png'
    )
  })

  it('없거나 빈 값은 null', () => {
    expect(pickOgImageUrl(undefined)).toBeNull()
    expect(pickOgImageUrl('')).toBeNull()
  })

  it('http·해석 불가 주소는 null', () => {
    expect(pickOgImageUrl('http://example.com/cover.png')).toBeNull()
    expect(pickOgImageUrl('not a url')).toBeNull()
    expect(pickOgImageUrl('data:image/png;base64,AAAA')).toBeNull()
  })

  it('노션이 발급한 만료형 주소(호스트·서명 파라미터)는 null', () => {
    expect(
      pickOgImageUrl(
        'https://prod-files-secure.s3.us-west-2.amazonaws.com/a.png?X-Amz-Signature=x'
      )
    ).toBeNull()
    expect(pickOgImageUrl('https://file.notion.so/a.png')).toBeNull()
    expect(
      pickOgImageUrl('https://cdn.example.com/a.png?X-Amz-Signature=abc')
    ).toBeNull()
  })
})

describe('buildPageMetadata', () => {
  const base = {
    description: '설명',
    path: '/projects',
    siteName: '사이트',
  }

  it('일반 페이지: 제목 템플릿 적용, og:title은 "제목 | 사이트명"', () => {
    const metadata = buildPageMetadata({ ...base, title: '프로젝트' })
    expect(metadata.title).toBe('프로젝트')
    expect(metadata.alternates).toEqual({ canonical: '/projects' })
    expect(metadata.openGraph).toMatchObject({
      title: '프로젝트 | 사이트',
      description: '설명',
      url: '/projects',
      siteName: '사이트',
      locale: 'ko_KR',
      type: 'website',
    })
    expect(metadata.twitter).toMatchObject({
      card: 'summary_large_image',
      title: '프로젝트 | 사이트',
    })
  })

  it('제목이 사이트 이름이면(홈) 템플릿을 붙이지 않는다', () => {
    const metadata = buildPageMetadata({ ...base, title: '사이트', path: '/' })
    expect(metadata.title).toEqual({ absolute: '사이트' })
    expect(metadata.openGraph).toMatchObject({ title: '사이트' })
  })

  it('이미지가 없으면 기본 OG 이미지를 명시적으로 넣는다', () => {
    const metadata = buildPageMetadata({ ...base, title: '프로젝트' })
    expect(metadata.openGraph).toMatchObject({
      images: [{ ...DEFAULT_OG_IMAGE, alt: '사이트' }],
    })
    expect(metadata.twitter).toMatchObject({
      images: [{ ...DEFAULT_OG_IMAGE, alt: '사이트' }],
    })
  })

  it('이미지를 지정하면 기본 이미지 대신 그것을 쓴다', () => {
    const image = { url: 'https://example.com/a.png', alt: '대표' }
    const metadata = buildPageMetadata({ ...base, title: '프로젝트', image })
    expect(metadata.openGraph).toMatchObject({ images: [image] })
  })

  it('article + 수정 시각이면 modifiedTime을 넣고, website면 넣지 않는다', () => {
    const article = buildPageMetadata({
      ...base,
      title: '상세',
      type: 'article',
      modifiedTime: '2026-11-20T00:00:00.000Z',
    })
    expect(article.openGraph).toMatchObject({
      type: 'article',
      modifiedTime: '2026-11-20T00:00:00.000Z',
    })

    const website = buildPageMetadata({
      ...base,
      title: '상세',
      modifiedTime: '2026-11-20T00:00:00.000Z',
    })
    expect(website.openGraph).not.toHaveProperty('modifiedTime')

    const articleNoTime = buildPageMetadata({
      ...base,
      title: '상세',
      type: 'article',
    })
    expect(articleNoTime.openGraph).not.toHaveProperty('modifiedTime')
  })
})
