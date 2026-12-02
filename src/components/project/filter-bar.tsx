'use client'

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type ChangeEvent,
  type CompositionEvent,
} from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Search } from 'lucide-react'
import { ActiveFilterChips } from '@/components/project/active-filter-chips'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  KEYWORD_DEBOUNCE_MS,
  MAX_KEYWORD_LENGTH,
  PROJECT_STATUSES,
} from '@/lib/constants'
import {
  filtersToSearchParams,
  hasActiveFilters,
  parseFilterParams,
  searchParamsToRecord,
  type ProjectFilters,
} from '@/lib/filters'

/** 상태 "전체" 선택지의 값 (Radix Select는 빈 문자열 값을 허용하지 않음) */
const ALL_STATUS = 'all'

interface FilterBarProps {
  /** 선택 가능한 개발언어 목록 (공개 프로젝트에서 추출, 빈도순). 비어 있으면 언어 영역을 숨긴다. */
  languageOptions: readonly string[]
}

/**
 * 프로젝트 필터 바 (진행 상태·개발언어·키워드, URL 쿼리와 동기화)
 * URL이 단일 진실 공급원이다: 조작하면 `?status=&lang=&q=`를 갱신하고, 새로고침·뒤로가기 시
 * 같은 URL에서 상태가 그대로 복원된다. `useSearchParams`를 쓰므로 상위에서 Suspense로 감싼다.
 * 히스토리 정책: 키워드 입력(디바운스·Enter)은 `replace`로 입력 중간 값이 쌓이지 않게 하고,
 * 상태·언어·칩 해제·초기화는 `push`로 뒤로가기 시 직전 필터가 복원되게 한다.
 * @param languageOptions - 선택 가능한 개발언어 목록
 */
export function FilterBar({ languageOptions }: FilterBarProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()
  const keywordRef = useRef<HTMLInputElement>(null)

  const filters = useMemo(
    () =>
      parseFilterParams(searchParamsToRecord(searchParams), languageOptions),
    [searchParams, languageOptions]
  )

  const [keywordInput, setKeywordInput] = useState(filters.keyword)

  /** 디바운스 타이머 */
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  /** 한글 등 IME 조합 중 여부 (조합 중에는 디바운스를 걸지 않는다) */
  const composingRef = useRef(false)
  /** 이 컴포넌트가 URL에 적용했지만 아직 URL에 반영되지 않은 키워드 (오래된 순) */
  const inflightKeywordsRef = useRef<string[]>([])
  /** 디바운스 콜백에서 쓰는 최신 필터 (타이머를 만들 때의 값이 아닌 현재 값) */
  const filtersRef = useRef(filters)
  useEffect(() => {
    filtersRef.current = filters
  })

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }

  // 언마운트 시 타이머 해제
  useEffect(() => clearTimer, [])

  // URL의 키워드가 바뀌면 입력창을 맞춘다 (뒤로가기·초기화 등 외부 변경).
  // 자신이 적용한 키워드가 뒤늦게 URL에 반영된 경우는 건너뛴다: 그러지 않으면
  // "ab" 반영 전에 "abc"를 입력했을 때 입력창이 "ab"로 되돌아간다.
  useEffect(() => {
    const inflight = inflightKeywordsRef.current
    const index = inflight.indexOf(filters.keyword)
    if (index >= 0) {
      // 해당 값과 그보다 먼저 적용한 값(건너뛰어진 이동)을 모두 정리한다
      inflightKeywordsRef.current = inflight.slice(index + 1)
      return
    }
    inflightKeywordsRef.current = []
    clearTimer()
    setKeywordInput(filters.keyword)
  }, [filters.keyword])

  /** 새 필터 조건을 URL에 반영 (스크롤 위치 유지) */
  const apply = (next: ProjectFilters, mode: 'push' | 'replace' = 'push') => {
    clearTimer()
    const lastKeyword =
      inflightKeywordsRef.current.at(-1) ?? filtersRef.current.keyword
    // 키워드만 바꾸는 중이고 값이 같으면 이동하지 않는다 (불필요한 히스토리·요청 방지)
    if (mode === 'replace' && next.keyword === lastKeyword) return

    if (next.keyword !== lastKeyword) {
      inflightKeywordsRef.current = [
        ...inflightKeywordsRef.current,
        next.keyword,
      ]
    }

    const query = filtersToSearchParams(next).toString()
    const href = query ? `${pathname}?${query}` : pathname
    startTransition(() => {
      if (mode === 'replace') router.replace(href, { scroll: false })
      else router.push(href, { scroll: false })
    })
  }

  /** 입력값을 검증한 키워드 (공백 제거·50자 절단) */
  const normalizeKeyword = (value: string) =>
    parseFilterParams({ q: value }, []).keyword

  /** 키워드 입력을 디바운스해 반영 (히스토리는 replace) */
  const scheduleKeyword = (value: string) => {
    clearTimer()
    timerRef.current = setTimeout(() => {
      timerRef.current = null
      apply(
        { ...filtersRef.current, keyword: normalizeKeyword(value) },
        'replace'
      )
    }, KEYWORD_DEBOUNCE_MS)
  }

  const handleKeywordChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { value } = event.target
    setKeywordInput(value)
    if (!composingRef.current) scheduleKeyword(value)
  }

  const handleCompositionStart = () => {
    composingRef.current = true
    clearTimer()
  }

  // 조합이 끝난 시점부터 디바운스를 센다
  const handleCompositionEnd = (event: CompositionEvent<HTMLInputElement>) => {
    composingRef.current = false
    scheduleKeyword(event.currentTarget.value)
  }

  /** 다른 조건을 바꿀 때는 입력창의 키워드를 함께 적용한다 (대기 중인 디바운스는 apply가 취소) */
  const currentKeyword = () => normalizeKeyword(keywordInput)

  const handleStatusChange = (value: string) => {
    apply({
      ...filters,
      keyword: currentKeyword(),
      status: PROJECT_STATUSES.find(status => status === value),
    })
  }

  const handleLanguageChange = (language: string, checked: boolean) => {
    const selected = new Set(filters.languages)
    if (checked) selected.add(language)
    else selected.delete(language)
    apply({
      ...filters,
      keyword: currentKeyword(),
      languages: languageOptions.filter(option => selected.has(option)),
    })
  }

  // Enter 제출은 디바운스를 건너뛰고 즉시 반영한다
  const handleKeywordSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    apply({ ...filters, keyword: currentKeyword() }, 'replace')
  }

  const handleReset = () => {
    setKeywordInput('')
    apply({ languages: [], keyword: '' })
    // 초기화 버튼은 곧 비활성화되므로 포커스를 입력창으로 옮겨 키보드 흐름을 유지한다
    keywordRef.current?.focus()
  }

  // 칩 해제 후에는 해제 버튼이 사라지므로 포커스를 입력창으로 옮긴다
  const removeStatus = () => {
    apply({ ...filters, keyword: currentKeyword(), status: undefined })
    keywordRef.current?.focus()
  }
  const removeLanguage = (language: string) => {
    apply({
      ...filters,
      keyword: currentKeyword(),
      languages: filters.languages.filter(name => name !== language),
    })
    keywordRef.current?.focus()
  }
  const removeKeyword = () => {
    setKeywordInput('')
    apply({ ...filters, keyword: '' })
    keywordRef.current?.focus()
  }

  return (
    <div
      className="bg-card flex flex-col gap-4 rounded-xl border p-4"
      aria-busy={isPending}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
        <form
          role="search"
          onSubmit={handleKeywordSubmit}
          className="flex flex-1 flex-col gap-1.5"
        >
          <Label htmlFor="filter-keyword">키워드</Label>
          <div className="flex gap-2">
            <Input
              ref={keywordRef}
              id="filter-keyword"
              name="q"
              type="search"
              value={keywordInput}
              onChange={handleKeywordChange}
              onCompositionStart={handleCompositionStart}
              onCompositionEnd={handleCompositionEnd}
              maxLength={MAX_KEYWORD_LENGTH}
              placeholder="제목·요약에서 검색"
              autoComplete="off"
            />
            <Button type="submit" variant="secondary">
              <Search aria-hidden="true" />
              검색
            </Button>
          </div>
        </form>

        <div className="flex flex-col gap-1.5 sm:w-44">
          <Label htmlFor="filter-status">진행 상태</Label>
          <Select
            value={filters.status ?? ALL_STATUS}
            onValueChange={handleStatusChange}
          >
            <SelectTrigger id="filter-status" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_STATUS}>전체</SelectItem>
              {PROJECT_STATUSES.map(status => (
                <SelectItem key={status} value={status}>
                  {status}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* 공개 프로젝트에 개발언어가 하나도 없으면 영역 자체를 숨긴다 */}
      {languageOptions.length > 0 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm leading-none font-medium">
            개발언어 (여러 개 선택 가능)
          </legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {languageOptions.map((language, index) => {
              // 언어 이름에 공백이 있을 수 있어 id는 인덱스로 만든다
              const id = `filter-lang-${index}`
              return (
                <div key={language} className="flex items-center gap-2">
                  <Checkbox
                    id={id}
                    checked={filters.languages.includes(language)}
                    onCheckedChange={checked =>
                      handleLanguageChange(language, checked === true)
                    }
                  />
                  {/* 라벨 전체가 클릭 영역이 되도록 위아래 여백을 두어 터치 대상을 넓힌다 */}
                  <Label
                    htmlFor={id}
                    className="cursor-pointer py-1.5 font-normal"
                  >
                    {language}
                  </Label>
                </div>
              )
            })}
          </div>
        </fieldset>
      )}

      <ActiveFilterChips
        filters={filters}
        onRemoveStatus={removeStatus}
        onRemoveLanguage={removeLanguage}
        onRemoveKeyword={removeKeyword}
      />

      <div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!hasActiveFilters(filters)}
          onClick={handleReset}
        >
          필터 초기화
        </Button>
      </div>
    </div>
  )
}
