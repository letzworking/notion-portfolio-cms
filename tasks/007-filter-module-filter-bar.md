# Task 007: 필터 로직 모듈 및 필터 바 컴포넌트 구현 (F003)

> 기준: `docs/ROADMAP.md` Phase 2 / 예상 1~1.5일 / 관련 기능: F003, F015 / 상태: 완료

## 개요

프로젝트 목록을 상태·개발언어·키워드로 거르는 **순수 함수 모듈**과, URL 쿼리(`?status=&lang=&q=`)와 동기화되는 **클라이언트 FilterBar**를 만든다. 서버(페이지의 `searchParams` 처리)와 클라이언트(FilterBar)가 같은 `parseFilterParams`를 쓰도록 노션·React에 의존하지 않게 작성했다.

## 관련 파일

- [x] `src/lib/filters.ts`: `parseFilterParams`, `filterProjects`, `sortProjects`, `filtersToSearchParams`, `searchParamsToRecord`, `hasActiveFilters`
- [x] `src/components/project/filter-bar.tsx`: 클라이언트 `FilterBar`
- [x] `src/lib/constants.ts`: `PROJECT_LANGUAGES`(허용 개발언어), `MAX_KEYWORD_LENGTH`(50) 추가

## 규칙 (확정)

| 항목      | 규칙                                                                                                                                               |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| 상태      | 허용된 6개 값만 인정, 여러 개면 첫 번째, 그 외는 무시                                                                                              |
| 개발언어  | 반복 파라미터(`lang=A&lang=B`)와 쉼표 구분(`lang=A,B`) 모두 허용, 허용 목록에 있는 값만 남기고 중복 제거, **OR** 조건                              |
| 키워드    | 앞뒤 공백 제거, **글자(코드 포인트) 기준 50자**로 자름(이모지가 깨지지 않음), 제목·요약에 대소문자 무시 부분 일치 (정규식이 아닌 단순 문자열 포함) |
| 조건 결합 | 상태 AND 언어(OR) AND 키워드                                                                                                                       |
| 정렬      | 최근 수정일 내림차순, 같거나 해석 불가한 날짜는 제목순 (원본 배열 불변)                                                                            |
| URL 갱신  | 조작할 때마다 `router.push` (뒤로가기로 복원), 스크롤 위치 유지                                                                                    |

## 수락 기준

- [x] 더미 데이터 기준 필터 결과 건수와 순서가 기대값과 일치한다
- [x] 허용되지 않은 상태·언어값은 오류 없이 무시되고 전체 목록이 보인다
- [x] 빈 값·공백 키워드·51자 이상·특수문자·이모지·대소문자 혼합 입력이 안전하게 처리된다
- [x] 결과 0건이면 `EmptyState`가 보인다
- [x] 새로고침·뒤로가기·앞으로가기·초기화에서 URL과 UI 상태가 일치한다
- [x] 키보드만으로 모든 필터를 조작할 수 있고 포커스가 유지된다
- [x] `npm run check-all`, `npm run build` 통과

## 구현 단계

- [x] 1. 상수 추가(`PROJECT_LANGUAGES`, `MAX_KEYWORD_LENGTH`)
- [x] 2. `lib/filters.ts` 순수 함수 작성
- [x] 3. `FilterBar` 작성 (shadcn select·checkbox·input·label·button 재사용)
- [x] 4. `/projects`에 임시 렌더링 후 Playwright MCP 테스트 (테스트 후 원복)
- [x] 5. 테스트 중 발견한 접근성 결함 3건 수정
- [x] 6. `check-all`, `build` 통과

## 테스트 체크리스트 (Playwright MCP)

- [x] 정상: 상태/언어/키워드 단독·조합 결과 건수와 정렬 순서
- [x] 오류: `?status=없는값`, `?lang=없는언어` 무시
- [x] 경계: `?lang=` 빈값, 공백 키워드, 51자 이상, 특수문자·이모지, 대소문자 혼합, 결과 0건 `EmptyState`
- [x] UI: URL 반영, 새로고침·뒤로가기·앞으로가기 복원, 초기화
- [x] 키보드만으로 조작 (입력 제출, 상태 선택, 체크박스 토글, 초기화)
- [x] 375px 레이아웃, 라이트/다크, 명도 대비
- [x] 콘솔 에러 0건

## 테스트 결과 (2026-11-30)

임시로 `/projects`에 필터 바·결과·순수 함수 검증 출력을 렌더링해 테스트하고 원복했다.

### 순수 함수 (서버에서 실제 실행한 결과)

| 입력                                               | 결과                                                                  |
| -------------------------------------------------- | --------------------------------------------------------------------- |
| `{}` / `status=없는값` / `lang=없는언어` / `lang=` | 모두 빈 조건 (오류 없음)                                              |
| `lang=[Python, Python, " TypeScript "]`            | `[Python, TypeScript]` (중복 제거·공백 제거)                          |
| `lang=Python,TypeScript,Cobol`                     | `[Python, TypeScript]`                                                |
| `q="   "`                                          | `""`                                                                  |
| `q` 51자                                           | 50자                                                                  |
| `q` 😀 × 60                                        | 😀 50개 (50글자, 깨짐 없음)                                           |
| `q="  RAG  "`                                      | `"RAG"`                                                               |
| `status=[완료, 중단]`                              | `완료` (첫 값)                                                        |
| 정렬 `[날짜 오류, 같은 날 b, 같은 날 a, 최신]`     | `최신 → a → b → 날짜 오류` (제목순 안정 정렬, 해석 불가 날짜는 맨 뒤) |

### 필터 결과 (URL 32개 케이스, 손으로 계산한 기대값과 자동 대조)

- 32건 모두 집합 일치 + 최근 수정일 내림차순 일치
- 상태별: 진행중 2 / 완료 3 / 운영중 2 / 검토중 1 / 보류 1 / 중단 1
- 언어별: Python 5 / TypeScript 5 / Kotlin 2 / JavaScript 3 / Java 1 / 문서 전용 0, Python+TypeScript(반복·쉼표) 8
- 조합: 완료+Python 2, 운영중+"학습" 1, 완료+"학습" 0
- 키워드: `rag`·`RAG`·`rAg`·`(RAG)` 모두 1, `요약` 2, `.*`·😀 0 (정규식으로 해석하지 않음)
- 무시되는 값: `status=없는값`·`lang=Cobol`·`lang=`·`q=%20%20`·`lang=Python&lang=bogus`(→ Python만) 정상
- 0건 4개 케이스에서만 `EmptyState` 표시, 나머지는 카드 표시

### UI 조작

| 시나리오                               | 결과                                                                      |
| -------------------------------------- | ------------------------------------------------------------------------- |
| 상태 선택 → 언어 체크 → 키워드 Enter   | URL이 `?status=완료` → `&lang=Python` → `&q=rag`로 누적, 건수 3 → 2 → 1   |
| 뒤로가기 2회                           | 직전 URL로 복원, 입력창·상태·체크박스 일치 (서버 결과는 약 1초 이내 갱신) |
| 새로고침 / URL 직접 진입               | 입력창·상태·체크박스·초기화 버튼 활성 상태 모두 복원                      |
| 초기화                                 | URL `/projects`, 10건, 입력·상태·체크 모두 비워짐, 버튼 비활성화          |
| 키워드 입력 후 제출 없이 체크박스 변경 | 입력값이 함께 적용 (`?lang=Python&q=rag`)                                 |
| 60자 URL / UI 입력                     | 입력창에 50자만 표시, `maxLength=50`                                      |
| 라벨 클릭                              | 체크박스 토글 (라벨 높이 26px)                                            |

### 키보드 / 접근성

- Tab 순서: 헤더 → 키워드 → 검색 → 진행 상태 → 개발언어 6개 → 초기화 → 카드
- 입력 후 Enter 제출, 상태 선택(Enter·방향키·Enter), 체크박스 Space 토글, 초기화 Enter 모두 동작
- 접근 가능한 이름: 입력·선택·체크박스 모두 `label`로 1:1 연결(중복 `aria-label` 없음), 언어 그룹은 `fieldset`+`legend`
- 명도 대비 (최저): 라이트 5.31(검색 버튼), 다크 6.16(플레이스홀더)
- 375px: 키워드·상태가 세로로 쌓이고 페이지 가로 스크롤 없음
- 콘솔 에러 0건

### 테스트 중 발견해 수정한 결함

1. **키워드 제출 후 포커스 소실**: `form`에 `key`를 써서 제출할 때마다 입력창이 다시 만들어져 포커스가 `body`로 이동 → 입력값을 state로 관리하고 URL 키워드가 바뀔 때만 동기화하도록 변경. 수정 후 같은 요소가 유지되고 포커스도 유지됨
2. **초기화 버튼 키보드 실행 후 포커스 소실**: 눌린 버튼이 곧바로 `disabled`가 되어 포커스가 사라짐 → 초기화 후 키워드 입력창으로 포커스 이동
3. **id에 공백**: `id="filter-lang-문서 전용"` (HTML 규격 위반) → 인덱스 기반 id로 변경
4. (개선) 체크박스 터치 영역이 16px이라 라벨을 클릭 영역으로 넓힘(높이 26px)

### 정적 검사

- `npm run check-all`: 통과 / `npm run build`: 통과

## 발견 사항 / 후속 처리

- **Task 008**: `FilterBar`는 `useSearchParams`를 쓰므로 페이지에서 `<Suspense>`로 감싸고, 페이지는 `parseFilterParams(await searchParams)` → `filterProjects` → `sortProjects` 순으로 처리. 결과 건수에 `aria-live="polite"` 적용 권장
- **Task 016**: 현재 조작마다 `router.push`로 히스토리가 쌓임(뒤로가기 복원 요구). 016에서 디바운스·칩과 함께 `router.replace`로 전환하고, `FilterBar`의 `languageOptions` prop으로 실데이터에서 추출한 언어 목록을 전달
- **체감 지연**: 조작 직후 컨트롤(클라이언트)은 즉시 바뀌고 결과 목록(서버 컴포넌트)은 잠시 뒤 갱신됨(개발 모드 기준 약 1초 이내). Task 008에서 결과 영역에 `aria-busy`/흐림 표시를 줄지 검토
- **테스트 도구**: 저장소에 단위 테스트 러너(vitest 등)가 없어 순수 함수는 실제 실행 환경에서 Playwright로 검증함. 필요하면 후속으로 도입 가능(ROADMAP 범위 밖)
- **Playwright 도구 제약**: 한글 키 입력과 `navigate_forward`를 지원하지 않아 영문 키워드와 `history.forward()`로 대체함

## 변경 사항 요약

- 신규: `src/lib/filters.ts`, `src/components/project/filter-bar.tsx`
- 수정: `src/lib/constants.ts` (`PROJECT_LANGUAGES`, `MAX_KEYWORD_LENGTH`)
