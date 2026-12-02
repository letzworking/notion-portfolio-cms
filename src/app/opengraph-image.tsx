import { ImageResponse } from 'next/og'
import { logger } from '@/lib/logger'
import { SITE_CONFIG } from '@/lib/site-config'

/**
 * 기본 OG 이미지 (1200x630 PNG) - F013
 * 사이트 이름과 한 줄 설명만 사용한다 (소유자 이름·비공개 데이터 미사용).
 * ImageResponse 기본 폰트에는 한글 글리프가 없어, 빌드 시 Google Fonts의 Noto Sans KR를
 * 사용할 글자만 서브셋(`text=`)으로 받아 전달한다. 실패하면 영문 문구로 대체한다 (빌드는 깨지지 않는다).
 */
export const alt = SITE_CONFIG.siteName
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

const TITLE_KO = SITE_CONFIG.siteName
const SUBTITLE_KO = '노션에서 관리하는 AI 프로젝트 기록'
const TITLE_EN = 'AI Project Portfolio'
const SUBTITLE_EN = 'Managed in Notion, published on the web'

/** 구글 폰트 CSS에서 폰트 파일 주소를 추출해 내려받는다 (실패 시 null) */
async function loadKoreanFont(text: string): Promise<ArrayBuffer | null> {
  try {
    const cssUrl = `https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@700&text=${encodeURIComponent(text)}`
    // 구형 UA를 보내야 ttf/otf 형식을 돌려준다 (ImageResponse는 woff2 미지원)
    const css = await (
      await fetch(cssUrl, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; U; Intel Mac OS X 10_6_8; de-at) AppleWebKit/533.21.1',
        },
        signal: AbortSignal.timeout(8000),
      })
    ).text()
    const match = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)
    if (!match) return null
    const res = await fetch(match[1], { signal: AbortSignal.timeout(8000) })
    if (!res.ok) return null
    return await res.arrayBuffer()
  } catch (error) {
    logger.warn('OG 이미지 한글 폰트 다운로드 실패, 영문 문구로 대체', {
      reason: error instanceof Error ? error.name : 'unknown',
    })
    return null
  }
}

export default async function OpengraphImage() {
  const font = await loadKoreanFont(TITLE_KO + SUBTITLE_KO)
  const title = font ? TITLE_KO : TITLE_EN
  const subtitle = font ? SUBTITLE_KO : SUBTITLE_EN

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '0 96px',
          background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
          color: '#f8fafc',
          fontFamily: font ? 'Noto Sans KR' : 'sans-serif',
        }}
      >
        <div
          style={{
            width: 96,
            height: 8,
            background: '#38bdf8',
            marginBottom: 40,
          }}
        />
        <div style={{ fontSize: 88, fontWeight: 700, lineHeight: 1.15 }}>
          {title}
        </div>
        <div style={{ fontSize: 40, marginTop: 28, color: '#cbd5e1' }}>
          {subtitle}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: font
        ? [{ name: 'Noto Sans KR', data: font, weight: 700, style: 'normal' }]
        : undefined,
    }
  )
}
