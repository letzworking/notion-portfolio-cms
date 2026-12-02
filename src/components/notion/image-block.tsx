import { ImageOff } from 'lucide-react'
import { FallbackImage } from '@/components/common/fallback-image'
import { isOptimizedImageUrl } from '@/lib/image-hosts'
import type { ImageBlock as ImageBlockModel } from '@/types/block'

interface ImageBlockProps {
  block: ImageBlockModel
}

/**
 * 이미지 블록 (alt 필수, 캡션이 있으면 figcaption으로 표시)
 * 원본 크기를 알 수 없어 16:9 기준 크기를 지정하고 실제 비율로 표시한다.
 * 원격 이미지 최적화는 `OPTIMIZED_IMAGE_HOSTS`(next.config.ts remotePatterns와 공유)에 등록된 호스트만 가능하다.
 * 그 밖의 호스트는 `unoptimized`로 원본을 그대로 표시한다 (미등록 호스트를 최적화하면 렌더링 오류가 난다).
 * @param block - 이미지 블록 모델
 */
export function ImageBlockView({ block }: ImageBlockProps) {
  // alt가 비어 있으면 캡션, 그것도 없으면 기본 문구를 사용한다
  const alt = block.alt || block.caption || '본문 이미지'

  return (
    <figure className="space-y-2">
      <FallbackImage
        src={block.url}
        alt={alt}
        width={1200}
        height={675}
        sizes="(min-width: 768px) 768px, 100vw"
        unoptimized={!isOptimizedImageUrl(block.url)}
        className="h-auto w-full rounded-lg border"
        fallback={
          <div
            role="img"
            aria-label={`${alt} (이미지를 불러오지 못했습니다)`}
            className="bg-muted text-muted-foreground flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-lg border p-4 text-center text-sm"
          >
            <ImageOff className="size-8" aria-hidden="true" />
            <span className="break-words">이미지를 불러오지 못했습니다</span>
            <span className="max-w-full break-words">{alt}</span>
          </div>
        }
      />
      {block.caption && (
        <figcaption className="text-muted-foreground text-center text-sm">
          {block.caption}
        </figcaption>
      )}
    </figure>
  )
}
