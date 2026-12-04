/**
 * 이미지 호스트 판별 테스트
 * next/image 최적화 허용 여부와 노션 만료형 파일 URL 판별.
 */

import { describe, expect, it } from 'vitest'
import {
  isNotionFileUrl,
  isOptimizedImageUrl,
  OPTIMIZED_IMAGE_HOSTS,
} from '@/lib/image-hosts'

describe('isOptimizedImageUrl', () => {
  it('등록된 호스트의 https 주소는 최적화 대상', () => {
    for (const host of OPTIMIZED_IMAGE_HOSTS) {
      expect(isOptimizedImageUrl(`https://${host}/a.png`), host).toBe(true)
    }
  })

  it('http는 최적화 대상이 아니다', () => {
    expect(isOptimizedImageUrl('http://images.unsplash.com/a.png')).toBe(false)
  })

  it('등록되지 않은 호스트는 아니다', () => {
    expect(isOptimizedImageUrl('https://example.com/a.png')).toBe(false)
  })

  it('호스트를 흉내 낸 주소는 아니다 (접미 도메인·경로·사용자 정보)', () => {
    for (const url of [
      'https://images.unsplash.com.evil.example/a.png',
      'https://evil.example/images.unsplash.com/a.png',
      'https://images.unsplash.com@evil.example/a.png',
      'https://xfile.notion.so/a.png',
    ]) {
      expect(isOptimizedImageUrl(url), url).toBe(false)
    }
  })

  it('해석할 수 없는 값은 false', () => {
    for (const url of [
      '',
      'not a url',
      '/relative.png',
      'data:image/png;base64,AAAA',
    ]) {
      expect(isOptimizedImageUrl(url), url).toBe(false)
    }
  })
})

describe('isNotionFileUrl (만료되는 노션 파일 주소)', () => {
  it('노션 파일 호스트는 만료형으로 본다', () => {
    for (const host of [
      'prod-files-secure.s3.us-west-2.amazonaws.com',
      's3.us-west-2.amazonaws.com',
      'file.notion.so',
      'www.notion.so',
    ]) {
      expect(isNotionFileUrl(`https://${host}/a.png`), host).toBe(true)
    }
  })

  it('다른 호스트라도 S3 서명 파라미터가 있으면 만료형이다', () => {
    expect(
      isNotionFileUrl('https://cdn.example.com/a.png?X-Amz-Signature=abc')
    ).toBe(true)
  })

  it('일반 외부 주소는 만료형이 아니다', () => {
    expect(isNotionFileUrl('https://example.com/a.png')).toBe(false)
    expect(isNotionFileUrl('https://example.com/a.png?x=1&v=2')).toBe(false)
    expect(isNotionFileUrl('https://images.unsplash.com/a.png')).toBe(false)
  })

  it('해석할 수 없는 값은 안전하게 만료형으로 취급한다', () => {
    for (const url of ['', 'not a url', '/relative.png']) {
      expect(isNotionFileUrl(url), url).toBe(true)
    }
  })
})
