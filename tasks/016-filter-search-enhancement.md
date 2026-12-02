# Task 016: 필터/검색 고도화 (F003)

> 기준: `docs/ROADMAP.md` Phase 4 / 예상 1일 / 관련 기능: F003 / 상태: ✅ 완료
> 선행: Task 007(필터 모듈·FilterBar), Task 012(목록 실데이터 연동). 참고 예시: `tasks/012-list-real-data.md`

## 개요

개발언어 필터 선택지를 고정 상수(`PROJECT_LANGUAGES`) 대신 **공개 프로젝트의 실데이터에서 동적으로 추출**(빈도순, 0건 언어 제외)하고, 키워드 입력에 300ms 디바운스, 적용 중인 필터를 **칩으로 표시·개별 해제**하는 기능을 추가한다. 입력 중 히스토리가 쌓이지 않도록 URL 갱신 방식을 정리하고 스크롤 위치를 유지한다. (Task 012에서 이관된 항목)

## 설계 메모 (구현 전 확인)

- **히스토리 정책 (ROADMAP과 다른 점, 확인 필요)**: ROADMAP은 "필터 변경 시 `router.replace`"로 적었지만, 상태·언어 변경까지 `replace`로 바꾸면 Task 007·015에서 통과시킨 "뒤로가기 시 필터 복원"이 깨진다. 기본안은 **키워드 입력(디바운스)만 `replace`, 상태·언어·칩 해제·초기화는 `push` 유지**. 입력 중간 값(`a`, `ab`…)이 히스토리에 쌓이는 문제만 해결한다.
- **URL → 입력창 동기화 경합**: 현재 `FilterBar`는 URL 키워드가 바뀌면 입력창을 덮어쓴다. 디바운스가 들어오면 "`ab` 반영 완료 전에 `abc`를 입력 → `ab`가 URL에 반영되며 입력창이 `ab`로 되돌아가는" 문제가 생긴다. 자신이 적용한 키워드(ref)는 동기화에서 제외한다.
- **한글 IME**: 조합 중(`compositionstart`~`compositionend`)에는 디바운스를 걸지 않고 조합 종료 시점부터 센다.
- **옵션 추출 기준**: 필터 적용 전 전체 공개 프로젝트에서 추출한다(필터 결과에서 추출하면 선택지가 사라진다).
- **허용 목록의 책임 이동**: `parseFilterParams`의 허용 언어가 동적 목록이 되므로 페이지(서버)가 같은 목록으로 파싱해야 한다. `PROJECT_LANGUAGES`는 더 이상 허용 목록이 아니므로 사용처를 전수 확인한 뒤 제거한다.
- 범위 외: 언어별 건수 표시, 상태 옵션 동적화(상태는 고정 6종 유지), 필터 상태 저장.

## 관련 파일

- [x] `src/lib/filters.ts` (`extractLanguageOptions(projects)` 순수 함수 추가: 빈도 내림차순·동률은 이름순, 빈 문자열 제거, 0건 제외)
- [x] `src/lib/constants.ts` (`KEYWORD_DEBOUNCE_MS = 300` 추가, `PROJECT_LANGUAGES` 사용처 정리)
- [x] `src/app/projects/(list)/page.tsx` (전체 목록에서 옵션 추출 → `parseFilterParams`·`FilterBar`에 전달)
- [x] `src/components/project/filter-bar.tsx` (디바운스·IME 처리·히스토리 정책·언어 옵션이 비면 언어 영역 숨김)
- [x] `src/components/project/active-filter-chips.tsx` (신규: 상태·언어·키워드 칩, 개별 해제 버튼 `aria-label="{조건} 필터 해제"`)

## 수락 기준

- [x] 언어 선택지가 공개 프로젝트의 실제 언어와 일치하고 빈도순으로 정렬된다 (0건 언어 없음)
- [x] 키워드는 마지막 입력 후 300ms 뒤에 한 번만 URL에 반영되고, 입력 중간 값이 히스토리에 남지 않는다
- [x] Enter 제출은 디바운스를 건너뛰고 즉시 반영된다
- [x] 활성 필터가 칩으로 표시되고, 칩 해제 시 해당 조건만 제거된다
- [x] URL로 존재하지 않는 언어를 넘겨도 칩·선택지에 나타나지 않고 무시된다
- [x] 공개 프로젝트의 언어가 모두 비어 있으면 언어 필터 영역이 숨겨진다
- [x] 필터 변경 후에도 스크롤 위치가 유지된다 (기존 `scroll: false`)
- [x] 입력 중 URL 갱신이 입력창 값을 덮어쓰지 않는다
- [x] `npm run check-all` 통과
- [x] `npm run build` 통과

## 구현 단계

- [x] 1. `PROJECT_LANGUAGES` 사용처 Grep으로 전수 확인 후 대체 방침 확정
- [x] 2. `extractLanguageOptions` 구현 (순수 함수, 불변)
- [x] 3. 목록 페이지에서 옵션 추출 후 파싱·`FilterBar`에 전달 (허용 언어 기본값 제거)
- [x] 4. 키워드 디바운스 + IME 조합 처리 + 정리(unmount 시 타이머 해제) + 자기 적용 키워드 경합 방지
- [x] 5. 히스토리 정책 적용 (키워드 `replace`, 나머지 `push`)
- [x] 6. `ActiveFilterChips` 구현, 언어 옵션 0개일 때 언어 영역 숨김
- [x] 7. 접근성 점검: 칩 해제 버튼 이름, 해제 후 포커스 이동(입력창), 결과 건수 `aria-live` 유지
- [x] 8. `check-all`·`build` 실행
- [x] 9. Playwright MCP 테스트 수행 및 결과 기록

## 테스트 체크리스트 (Playwright MCP)

> 프로덕션 빌드(`npm run build && npm run start`) 기준. 공개 대상은 해봄 AI·daily-tarot·실록 3건.

**정상**

- [x] 언어 선택지가 노션 '포트폴리오 프로젝트' 공개 대상 3건의 `개발언어` 합집합과 일치하고, 빈도 내림차순(동률 이름순)이다
- [x] 상태·언어·키워드를 모두 적용하면 칩이 3종 표시되고, 각 칩 해제 시 해당 조건만 URL에서 제거된다
- [x] 키워드를 빠르게 `abc` 입력 시 URL 갱신이 300ms 후 1회 (`browser_evaluate`로 `history.length` 전후 비교, `performance`로 네비게이션 횟수 확인)
- [x] 키워드 입력 후 Enter → 즉시 반영
- [x] 상태·언어 변경 후 뒤로가기 → 직전 필터 상태 복원 (Task 007 회귀)
- [x] 결과 건수 문구가 디바운스 반영 후 갱신된다

**오류**

- [x] `?lang=없는언어`, `?lang=Java,없는언어`: 오류 없이 무시, 칩·선택지에 미표시
- [x] `?status=없는값` 무시 (회귀)

**경계**

- [x] 입력 중 URL이 늦게 갱신되어도 입력창 값이 되돌아가지 않는다 (느린 네트워크 모의 또는 연속 입력)
- [x] IME 조합 이벤트(`compositionstart`/`end` 수동 디스패치) 중에는 URL이 바뀌지 않고 종료 후 반영된다
- [x] 모든 필터 동시 적용 → 결과 0건 → 빈 상태 UI + 필터 초기화 버튼
- [x] 공백만 있는 키워드, 51자 이상 키워드(50자 절단), 이모지·특수문자 키워드 (Task 007 회귀)
- [x] 언어 옵션이 비는 경우 언어 영역이 숨겨짐 (순수 함수 단독 검증 + 가능하면 노션 임시 변경, 변경 시 사용자 승인 후 원복)
- [x] 375px 뷰포트에서 필터 바·칩이 줄바꿈되고 가로 스크롤 없음, 라이트/다크 모두 확인
- [x] 키보드만으로 칩 해제·언어 선택·초기화 조작 가능

**공통**

- [x] 콘솔 에러 0건
- [x] 보안: 목록 HTML·RSC 페이로드에서 비공개 속성명·비공개 행 제목·API 키 0건 (언어 옵션 추출 경로 추가 확인)

## 테스트 결과

프로덕션 빌드(`npm run build && npm run start`) + Playwright MCP, 공개 대상 3건(해봄 AI·실록·daily-tarot) 기준. `check-all`·`build` 통과.

**정상** — 모두 통과

- 언어 선택지: TypeScript, Java. 카드 3건의 개발언어 합집합(TypeScript 2건·Java 1건)과 일치, 빈도순.
- 상태·언어·키워드 동시 적용 시 칩 3종(`상태: 완료`/`언어: TypeScript`/`키워드: a`) 표시, 칩별 해제 시 해당 조건만 URL에서 제거(해제 후 포커스는 입력창으로 이동).
- 키워드 `daily`를 50ms 간격으로 입력: 입력 중 URL 불변, 마지막 입력 후 1회만 반영, `history.length` 전후 동일(replace).
- Enter 제출: 250ms 이내 즉시 반영, `history.length` 불변.
- 언어 2회 변경 후 뒤로가기: 직전 필터(`lang=TypeScript`)로 복원(Task 007 회귀). 결과 건수 문구는 반영 후 `조건에 맞는 프로젝트 1건`으로 갱신.

**오류** — 통과

- `?lang=없는언어`: 칩·체크 0건, 전체 3건. `?lang=Java,없는언어`: `언어: Java` 칩만, 1건. `?status=없는값`: 무시.

**경계** — 통과

- 느린 응답(라우트 지연 900ms)에서 `ta` 반영 대기 중 `rot` 추가 입력: 입력창이 `ta`로 되돌아가지 않고 최종 `tarot`, URL `?q=tarot`.
- IME: `compositionstart` 후 `해봄` 삽입, 700ms 대기 중 URL 불변, `compositionend` 후 반영(`?q=해봄`).
- 모든 필터 동시 적용 0건: 빈 상태 UI + `필터 초기화` 노출.
- 공백만→전체 3건, 60자→절단 처리, 이모지·`<script>`·`.*`→오류 없이 0건.
- 375px에서 칩 줄바꿈, 가로 스크롤 없음(긴 키워드 칩은 말줄임).
- 칩 해제·초기화는 `button`이며 해제 후 포커스가 입력창으로 이동.
- 언어 옵션이 빈 경우: 노션 실데이터로 재검증 완료(2026-12-02, Task 019 "노션 실데이터 재검증" 참고). 공개 3건의 `개발언어`를 모두 비우고 `tag: projects` 재검증 → `/projects` HTML에 `languageOptions` 빈 배열, "개발언어 (여러 개 선택 가능)" 영역 없음(통과). 원복 후 `["TypeScript","Java"]` 복구. 순수 함수 검증(`extractLanguageOptions`)도 병행했다.

**공통** — 통과

- 콘솔 에러 0건. 목록 HTML·RSC(쿼리 포함)에서 키·`NOTION_`·DB·data source·로컬 경로 패턴 0건.

**순수 함수 검증(보조)**: 빈도순·동률 이름순·중복/빈 문자열 제거·원본 불변·0건, `parseFilterParams` 무시 규칙 10항목 통과.

**참고**: 키워드를 입력해 `replace`한 항목은 직전 상태·언어 push 항목을 덮어쓴다(예: 상태→언어→키워드 후 뒤로가기 시 상태까지 복원). 결정 1의 정책 그대로의 결과다.

## 변경 사항 요약

- 수정: `src/lib/filters.ts`(`extractLanguageOptions` 추가, `parseFilterParams`의 허용 언어를 필수 인자로 변경), `src/lib/constants.ts`(`KEYWORD_DEBOUNCE_MS` 추가, `PROJECT_LANGUAGES` 제거 — 사용처는 filters·filter-bar뿐이었고 모두 교체), `src/app/projects/(list)/page.tsx`(전체 공개 목록에서 옵션 추출 → 파싱·FilterBar 전달), `src/components/project/filter-bar.tsx`(디바운스, IME 조합 처리, 자기 적용 키워드 경합 방지, 키워드만 `replace`, 칩 연동, 언어 옵션이 비면 영역 숨김)
- 추가: `src/components/project/active-filter-chips.tsx`
- 결정: 히스토리는 키워드(디바운스·Enter)만 `replace`, 상태·언어·칩 해제·초기화는 `push`. 입력창 동기화는 "적용했지만 아직 URL에 반영되지 않은 키워드" 목록으로 자기 적용분을 건너뛴다.
- 의존성 추가 없음.
- 알려진 한계: 없음(언어 옵션 0개 시나리오는 노션 실데이터로 재검증 완료).
