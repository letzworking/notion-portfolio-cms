import { X } from 'lucide-react'
import type { ProjectFilters } from '@/lib/filters'

interface ActiveFilterChipsProps {
  /** 검증을 마친 현재 필터 조건 (URL 기준) */
  filters: ProjectFilters
  onRemoveStatus: () => void
  onRemoveLanguage: (language: string) => void
  onRemoveKeyword: () => void
}

interface ChipProps {
  /** 칩에 표시하는 문구 */
  label: string
  /** 스크린리더용 조건 이름 (해제 버튼 이름 `{조건} 필터 해제`에 사용) */
  name: string
  onRemove: () => void
}

/** 해제 버튼이 있는 칩 하나 */
function Chip({ label, name, onRemove }: ChipProps) {
  return (
    <li className="bg-secondary text-secondary-foreground inline-flex max-w-full items-center gap-1 rounded-full border py-0.5 pr-1 pl-3 text-sm">
      <span className="truncate">{label}</span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`${name} 필터 해제`}
        className="hover:bg-muted focus-visible:ring-ring inline-flex size-7 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-[3px]"
      >
        <X className="size-3.5" aria-hidden="true" />
      </button>
    </li>
  )
}

/**
 * 적용 중인 필터를 칩으로 표시하고 개별 해제할 수 있게 한다 (F003)
 * 적용 중인 조건이 없으면 아무것도 그리지 않는다.
 * 화면에 보이는 값은 이미 `parseFilterParams`로 검증된 값뿐이다.
 */
export function ActiveFilterChips({
  filters,
  onRemoveStatus,
  onRemoveLanguage,
  onRemoveKeyword,
}: ActiveFilterChipsProps) {
  if (!filters.status && filters.languages.length === 0 && !filters.keyword) {
    return null
  }

  return (
    <ul aria-label="적용 중인 필터" className="flex flex-wrap gap-2">
      {filters.status && (
        <Chip
          label={`상태: ${filters.status}`}
          name={`상태 ${filters.status}`}
          onRemove={onRemoveStatus}
        />
      )}
      {filters.languages.map(language => (
        <Chip
          key={language}
          label={`언어: ${language}`}
          name={`언어 ${language}`}
          onRemove={() => onRemoveLanguage(language)}
        />
      ))}
      {filters.keyword && (
        <Chip
          label={`키워드: ${filters.keyword}`}
          name={`키워드 ${filters.keyword}`}
          onRemove={onRemoveKeyword}
        />
      )}
    </ul>
  )
}
