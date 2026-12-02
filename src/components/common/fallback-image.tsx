'use client'

import { useEffect, useRef, useState, type ComponentProps } from 'react'
import Image from 'next/image'

interface FallbackImageProps extends ComponentProps<typeof Image> {
  /** 이미지 로드에 실패했을 때 대신 보여줄 내용 (레이아웃이 무너지지 않도록 같은 크기로 만든다) */
  fallback: React.ReactNode
}

/**
 * 로드 실패 시 대체 내용을 보여주는 이미지
 * 노션 `file` 이미지는 서명 URL이라 약 1시간 뒤 만료되고, 만료된 원본은 `next/image` 최적화 경로도
 * 가져오지 못한다. 서버에서 렌더된 `<img>`가 하이드레이션 전에 이미 실패하면 React의 `onError`가
 * 호출되지 않으므로, 마운트 시점에 `complete && naturalWidth === 0`도 함께 확인한다.
 */
export function FallbackImage({ fallback, alt, ...props }: FallbackImageProps) {
  // 실패한 src를 기억한다 (src가 바뀌면 자동으로 다시 시도)
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const imageRef = useRef<HTMLImageElement>(null)
  const src = typeof props.src === 'string' ? props.src : String(props.src)

  useEffect(() => {
    const image = imageRef.current
    if (image && image.complete && image.naturalWidth === 0) {
      setFailedSrc(src)
    }
  }, [src])

  if (failedSrc === src) return <>{fallback}</>

  return (
    <Image
      {...props}
      alt={alt}
      ref={imageRef}
      onError={event => {
        setFailedSrc(src)
        props.onError?.(event)
      }}
    />
  )
}
