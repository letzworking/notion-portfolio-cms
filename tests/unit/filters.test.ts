/**
 * 프로젝트 필터·정렬 순수 함수 테스트 (F003)
 * URL 쿼리 검증, 필터 적용, 정렬, 선택지 추출, URL 직렬화 왕복.
 */

import { describe, expect, it } from 'vitest'
import { MAX_KEYWORD_LENGTH, PROJECT_STATUSES } from '@/lib/constants'
import {
  extractLanguageOptions,
  filterProjects,
  filtersToSearchParams,
  hasActiveFilters,
  parseFilterParams,
  searchParamsToRecord,
  sortProjects,
  type ProjectFilters,
} from '@/lib/filters'
import { getProjectIds, makeProject } from '@tests/helpers/project-factory'

const LANGUAGES = ['TypeScript', 'Python', 'Go']

const EMPTY_FILTERS: ProjectFilters = {
  status: undefined,
  languages: [],
  keyword: '',
}

describe('parseFilterParams', () => {
  it('쿼리가 없으면 빈 조건', () => {
    expect(parseFilterParams({}, LANGUAGES)).toEqual(EMPTY_FILTERS)
  })

  it('허용된 진행 상태 6종을 모두 인정한다', () => {
    for (const status of PROJECT_STATUSES) {
      expect(parseFilterParams({ status }, LANGUAGES).status, status).toBe(
        status
      )
    }
  })

  it('허용되지 않은 진행 상태는 오류 없이 무시한다', () => {
    for (const status of ['', '없는상태', 'DONE', '__proto__', '완료함']) {
      expect(parseFilterParams({ status }, LANGUAGES).status, status).toBe(
        undefined
      )
    }
  })

  it('진행 상태의 앞뒤 공백은 제거하고, 배열이면 첫 번째 값만 본다', () => {
    expect(parseFilterParams({ status: ' 완료 ' }, LANGUAGES).status).toBe(
      '완료'
    )
    expect(
      parseFilterParams({ status: ['진행중', '완료'] }, LANGUAGES).status
    ).toBe('진행중')
    // 첫 번째가 잘못됐으면 뒤의 유효한 값으로 대체하지 않는다
    expect(
      parseFilterParams({ status: ['잘못', '완료'] }, LANGUAGES).status
    ).toBe(undefined)
  })

  it('개발언어: 단일·반복·쉼표 구분을 모두 허용하고 중복을 제거한다', () => {
    expect(parseFilterParams({ lang: 'Python' }, LANGUAGES).languages).toEqual([
      'Python',
    ])
    expect(
      parseFilterParams({ lang: ['TypeScript', 'Go'] }, LANGUAGES).languages
    ).toEqual(['TypeScript', 'Go'])
    expect(
      parseFilterParams({ lang: 'TypeScript,Python' }, LANGUAGES).languages
    ).toEqual(['TypeScript', 'Python'])
    expect(
      parseFilterParams({ lang: ['TypeScript,Go', 'Go,Python'] }, LANGUAGES)
        .languages
    ).toEqual(['TypeScript', 'Go', 'Python'])
  })

  it('개발언어: 허용 목록 밖 값·빈 조각·공백은 버리고 앞뒤 공백은 제거한다', () => {
    expect(
      parseFilterParams(
        { lang: ' TypeScript , ,Rust,python,__proto__,,Go' },
        LANGUAGES
      ).languages
    ).toEqual(['TypeScript', 'Go'])
  })

  it('허용 언어 목록이 비어 있으면 어떤 언어도 인정하지 않는다', () => {
    expect(parseFilterParams({ lang: 'TypeScript' }, []).languages).toEqual([])
  })

  it('키워드: 앞뒤 공백을 제거하고, 없으면 빈 문자열', () => {
    expect(parseFilterParams({ q: '  노션  ' }, LANGUAGES).keyword).toBe('노션')
    expect(parseFilterParams({ q: '   ' }, LANGUAGES).keyword).toBe('')
    expect(parseFilterParams({ q: undefined }, LANGUAGES).keyword).toBe('')
  })

  it('키워드: 배열이면 첫 번째 값만 사용한다', () => {
    expect(parseFilterParams({ q: ['첫째', '둘째'] }, LANGUAGES).keyword).toBe(
      '첫째'
    )
    expect(parseFilterParams({ q: [] }, LANGUAGES).keyword).toBe('')
  })

  it('키워드: 50자는 유지하고 51자부터 50자로 자른다', () => {
    expect(MAX_KEYWORD_LENGTH).toBe(50)
    const exact = 'a'.repeat(50)
    expect(parseFilterParams({ q: exact }, LANGUAGES).keyword).toBe(exact)
    expect(parseFilterParams({ q: 'a'.repeat(51) }, LANGUAGES).keyword).toBe(
      exact
    )
    expect(parseFilterParams({ q: 'a'.repeat(5000) }, LANGUAGES).keyword).toBe(
      exact
    )
  })

  it('키워드: 이모지(서로게이트 쌍)를 중간에서 자르지 않는다', () => {
    const keyword = parseFilterParams({ q: '😀'.repeat(60) }, LANGUAGES).keyword
    expect(Array.from(keyword)).toHaveLength(50)
    expect(keyword).toBe('😀'.repeat(50))
  })

  it('키워드: 특수문자·HTML은 문자열 그대로 두고 해석하지 않는다', () => {
    const raw = '<script>alert(1)</script> & "quote" .*+?'
    expect(parseFilterParams({ q: raw }, LANGUAGES).keyword).toBe(raw)
  })

  it('세 조건을 함께 해석한다', () => {
    expect(
      parseFilterParams(
        { status: '운영중', lang: ['Go'], q: '  api ' },
        LANGUAGES
      )
    ).toEqual({ status: '운영중', languages: ['Go'], keyword: 'api' })
  })
})

describe('extractLanguageOptions', () => {
  it('프로젝트가 없으면 빈 배열', () => {
    expect(extractLanguageOptions([])).toEqual([])
  })

  it('프로젝트 수 내림차순, 같으면 이름순으로 정렬한다', () => {
    const projects = [
      makeProject({ id: '1', languages: ['TypeScript', 'Python'] }),
      makeProject({ id: '2', languages: ['TypeScript', 'Rust'] }),
      makeProject({ id: '3', languages: ['TypeScript', 'Python', 'Go'] }),
    ]
    // TypeScript 3, Python 2, Go 1 = Rust 1 (같으면 이름순 → Go, Rust)
    expect(extractLanguageOptions(projects)).toEqual([
      'TypeScript',
      'Python',
      'Go',
      'Rust',
    ])
  })

  it('한 프로젝트 안에서 같은 언어가 중복돼도 1건으로 센다', () => {
    const projects = [
      makeProject({ id: '1', languages: ['Go', 'Go', ' Go '] }),
      makeProject({ id: '2', languages: ['Rust'] }),
      makeProject({ id: '3', languages: ['Rust'] }),
    ]
    // Go는 중복이 있어도 1건, Rust는 2건 → Rust가 먼저
    expect(extractLanguageOptions(projects)).toEqual(['Rust', 'Go'])
  })

  it('공백을 제거하고 빈 문자열·공백뿐인 값은 제외한다', () => {
    const projects = [
      makeProject({ id: '1', languages: [' TypeScript ', '', '   '] }),
      makeProject({ id: '2', languages: ['TypeScript'] }),
    ]
    expect(extractLanguageOptions(projects)).toEqual(['TypeScript'])
  })

  it('개발언어가 모두 비어 있으면 선택지가 없다 (0건 언어는 나오지 않는다)', () => {
    expect(
      extractLanguageOptions([
        makeProject({ id: '1', languages: [] }),
        makeProject({ id: '2', languages: [''] }),
      ])
    ).toEqual([])
  })

  it('원본 배열과 프로젝트를 바꾸지 않는다', () => {
    const projects = Object.freeze([
      Object.freeze(
        makeProject({
          id: '1',
          languages: Object.freeze([' Go ', 'Go']) as unknown as string[],
        })
      ),
    ])
    expect(() => extractLanguageOptions(projects)).not.toThrow()
    expect(projects[0].languages).toEqual([' Go ', 'Go'])
  })
})

describe('searchParamsToRecord', () => {
  it('모든 값을 배열로 모으고, 같은 키는 한 번만 담는다', () => {
    const record = searchParamsToRecord(
      new URLSearchParams('status=완료&lang=Go&lang=Rust&q=api')
    )
    expect(record).toEqual({
      status: ['완료'],
      lang: ['Go', 'Rust'],
      q: ['api'],
    })
  })

  it('빈 쿼리는 빈 객체', () => {
    expect(searchParamsToRecord(new URLSearchParams())).toEqual({})
  })

  it('변환 결과를 parseFilterParams가 그대로 해석한다', () => {
    const record = searchParamsToRecord(
      new URLSearchParams('status=진행중&lang=Go,Python&q=%20노션%20')
    )
    expect(parseFilterParams(record, LANGUAGES)).toEqual({
      status: '진행중',
      languages: ['Go', 'Python'],
      keyword: '노션',
    })
  })
})

describe('filtersToSearchParams', () => {
  it('빈 조건은 빈 쿼리', () => {
    expect(filtersToSearchParams(EMPTY_FILTERS).toString()).toBe('')
  })

  it('있는 조건만 직렬화하고, 언어는 반복 파라미터로 만든다', () => {
    const params = filtersToSearchParams({
      status: '완료',
      languages: ['Go', 'Rust'],
      keyword: 'api',
    })
    expect(params.get('status')).toBe('완료')
    expect(params.getAll('lang')).toEqual(['Go', 'Rust'])
    expect(params.get('q')).toBe('api')

    const onlyKeyword = filtersToSearchParams({
      ...EMPTY_FILTERS,
      keyword: '노션',
    })
    expect([...onlyKeyword.keys()]).toEqual(['q'])
  })

  it('조건 → URL → 조건 왕복이 같은 값을 돌려준다 (한글·특수문자·쉼표 포함)', () => {
    const allowed = ['C++', 'TypeScript', 'Go']
    const cases: ProjectFilters[] = [
      EMPTY_FILTERS,
      { status: '운영중', languages: [], keyword: '' },
      { status: undefined, languages: ['C++', 'Go'], keyword: '' },
      {
        status: '검토중',
        languages: ['TypeScript'],
        keyword: '한글 & 특수 =?#',
      },
      { status: '중단', languages: ['Go', 'TypeScript'], keyword: '😀' },
    ]
    for (const filters of cases) {
      const query = filtersToSearchParams(filters).toString()
      const parsed = parseFilterParams(
        searchParamsToRecord(new URLSearchParams(query)),
        allowed
      )
      expect(parsed, query).toEqual(filters)
    }
  })
})

describe('hasActiveFilters', () => {
  it('아무 조건도 없으면 false', () => {
    expect(hasActiveFilters(EMPTY_FILTERS)).toBe(false)
  })

  it('상태·언어·키워드 중 하나라도 있으면 true', () => {
    expect(hasActiveFilters({ ...EMPTY_FILTERS, status: '완료' })).toBe(true)
    expect(hasActiveFilters({ ...EMPTY_FILTERS, languages: ['Go'] })).toBe(true)
    expect(hasActiveFilters({ ...EMPTY_FILTERS, keyword: 'a' })).toBe(true)
  })
})

describe('filterProjects', () => {
  const projects = [
    makeProject({
      id: 'a',
      title: 'Notion 포트폴리오',
      summary: '노션을 CMS로 쓰는 웹사이트',
      status: '운영중',
      languages: ['TypeScript'],
      highlight: '숨은키워드',
    }),
    makeProject({
      id: 'b',
      title: 'API 서버',
      summary: 'Python으로 만든 REST API',
      status: '완료',
      languages: ['Python', 'Go'],
    }),
    makeProject({
      id: 'c',
      title: '데이터 파이프라인',
      summary: 'TypeScript와 Python 혼용',
      status: '진행중',
      languages: ['TypeScript', 'Python'],
    }),
    makeProject({
      id: 'd',
      title: '언어 미기재',
      summary: '개발언어가 비어 있음',
      status: '완료',
      languages: [],
    }),
  ]

  it('조건이 없으면 전부 반환하고, 입력 배열은 그대로 둔다', () => {
    const result = filterProjects(projects, EMPTY_FILTERS)
    expect(getProjectIds(result)).toEqual(['a', 'b', 'c', 'd'])
    expect(result).not.toBe(projects)
    expect(projects).toHaveLength(4)
  })

  it('상태: 일치하는 프로젝트만', () => {
    expect(
      getProjectIds(
        filterProjects(projects, { ...EMPTY_FILTERS, status: '완료' })
      )
    ).toEqual(['b', 'd'])
  })

  it('개발언어: 선택한 언어 중 하나라도 포함하면 통과 (OR)', () => {
    expect(
      getProjectIds(
        filterProjects(projects, { ...EMPTY_FILTERS, languages: ['Go'] })
      )
    ).toEqual(['b'])
    expect(
      getProjectIds(
        filterProjects(projects, {
          ...EMPTY_FILTERS,
          languages: ['TypeScript', 'Go'],
        })
      )
    ).toEqual(['a', 'b', 'c'])
  })

  it('키워드: 제목·요약에 대소문자 구분 없이 부분 일치', () => {
    const find = (keyword: string) =>
      getProjectIds(filterProjects(projects, { ...EMPTY_FILTERS, keyword }))
    expect(find('notion')).toEqual(['a'])
    expect(find('NOTION')).toEqual(['a'])
    expect(find('python')).toEqual(['b', 'c'])
    expect(find('파이프')).toEqual(['c'])
  })

  it('키워드: 제목·요약 밖의 필드(핵심 성과 등)는 검색하지 않는다', () => {
    expect(
      filterProjects(projects, { ...EMPTY_FILTERS, keyword: '숨은키워드' })
    ).toEqual([])
  })

  it('키워드: 정규식 특수문자는 문자 그대로 비교한다 (예외 없음)', () => {
    for (const keyword of ['.*', '(', '[a-z]', '\\', '+?']) {
      expect(() =>
        filterProjects(projects, { ...EMPTY_FILTERS, keyword })
      ).not.toThrow()
      expect(
        filterProjects(projects, { ...EMPTY_FILTERS, keyword }),
        keyword
      ).toEqual([])
    }
  })

  it('키워드: 한글 조합형(NFD)과 완성형(NFC)을 같은 글자로 본다', () => {
    const nfd = '데이터'.normalize('NFD')
    expect(nfd).not.toBe('데이터')
    expect(
      getProjectIds(
        filterProjects(projects, { ...EMPTY_FILTERS, keyword: nfd })
      )
    ).toEqual(['c'])
  })

  it('조건 사이는 AND로 결합한다', () => {
    expect(
      getProjectIds(
        filterProjects(projects, {
          status: '진행중',
          languages: ['Python'],
          keyword: '파이프라인',
        })
      )
    ).toEqual(['c'])
    // 상태는 맞지만 언어가 다르면 제외
    expect(
      filterProjects(projects, {
        status: '진행중',
        languages: ['Go'],
        keyword: '',
      })
    ).toEqual([])
  })

  it('결과가 0건이면 빈 배열, 프로젝트가 없어도 예외 없음', () => {
    expect(
      filterProjects(projects, { ...EMPTY_FILTERS, keyword: '존재하지않는말' })
    ).toEqual([])
    expect(filterProjects([], { ...EMPTY_FILTERS, status: '완료' })).toEqual([])
  })

  it('개발언어가 비어 있는 프로젝트는 언어 필터에서 제외된다', () => {
    expect(
      getProjectIds(
        filterProjects(projects, {
          ...EMPTY_FILTERS,
          languages: ['TypeScript', 'Python', 'Go'],
        })
      )
    ).not.toContain('d')
  })
})

describe('sortProjects', () => {
  it('최근 수정일 내림차순으로 정렬한다', () => {
    const projects = [
      makeProject({ id: 'old', updatedAt: '2025-01-01T00:00:00.000Z' }),
      makeProject({ id: 'new', updatedAt: '2026-06-01T00:00:00.000Z' }),
      makeProject({ id: 'mid', updatedAt: '2026-01-01T00:00:00.000Z' }),
    ]
    expect(getProjectIds(sortProjects(projects))).toEqual(['new', 'mid', 'old'])
  })

  it('원본 배열의 순서를 바꾸지 않고 새 배열을 반환한다', () => {
    const projects = [
      makeProject({ id: 'old', updatedAt: '2025-01-01T00:00:00.000Z' }),
      makeProject({ id: 'new', updatedAt: '2026-06-01T00:00:00.000Z' }),
    ]
    const sorted = sortProjects(projects)
    expect(sorted).not.toBe(projects)
    expect(getProjectIds(projects)).toEqual(['old', 'new'])
  })

  it('수정일이 같으면 제목 순으로 안정적으로 정렬한다 (입력 순서와 무관)', () => {
    const same = '2026-03-01T00:00:00.000Z'
    const a = makeProject({ id: 'a', title: '가나다', updatedAt: same })
    const b = makeProject({ id: 'b', title: '나다라', updatedAt: same })
    const c = makeProject({ id: 'c', title: '다라마', updatedAt: same })
    expect(getProjectIds(sortProjects([c, a, b]))).toEqual(['a', 'b', 'c'])
    expect(getProjectIds(sortProjects([b, c, a]))).toEqual(['a', 'b', 'c'])
  })

  it('표기가 달라도 같은 시각이면 같은 날짜로 보고 제목으로 정렬한다', () => {
    const utc = makeProject({
      id: 'utc',
      title: '나',
      updatedAt: '2026-01-01T00:00:00.000Z',
    })
    const kst = makeProject({
      id: 'kst',
      title: '가',
      updatedAt: '2026-01-01T09:00:00+09:00',
    })
    expect(getProjectIds(sortProjects([utc, kst]))).toEqual(['kst', 'utc'])
  })

  it('해석할 수 없는 날짜는 가장 오래된 것으로 취급하고 예외를 내지 않는다', () => {
    const projects = [
      makeProject({ id: 'bad', title: '가', updatedAt: 'not-a-date' }),
      makeProject({ id: 'empty', title: '나', updatedAt: '' }),
      makeProject({
        id: 'ok',
        title: '다',
        updatedAt: '2020-01-01T00:00:00.000Z',
      }),
    ]
    expect(() => sortProjects(projects)).not.toThrow()
    // 정상 날짜가 먼저, 해석 불가 둘은 제목 순
    expect(getProjectIds(sortProjects(projects))).toEqual([
      'ok',
      'bad',
      'empty',
    ])
  })

  it('빈 배열·1건도 처리한다', () => {
    expect(sortProjects([])).toEqual([])
    const one = makeProject({ id: 'only' })
    expect(sortProjects([one])).toEqual([one])
  })
})
