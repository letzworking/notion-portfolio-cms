# Task 026: 필터·정렬·인접·대표·블록 변환 단위 테스트

> 기준: `docs/ROADMAP.md` Phase 6 / 예상 1~1.5일 / 관련 기능: F003, F004, F005 / 상태: ✅ 완료
> 선행: Task 024(Vitest 환경·픽스처). 참고 예시: `tasks/025-parser-security-tests.md`. 완료 판정: 전환 기간 예외(`check-all`·`build` + 자동화 테스트).

## 개요

방문자가 보는 목록·상세·홈의 핵심 로직(필터·정렬·이전/다음·대표 선정)과 노션 본문 변환 경로(블록 변환기·트리 조회·페이지네이션·동시성 제한)를 단위 테스트로 고정한다(소스 변경은 테스트가 찾아낸 결함 1건의 수정뿐). 커버리지 임계값(라인 90%·분기 80%)을 설정해, 이후 순수 함수가 테스트 없이 늘거나 테스트가 빠지면 `npm run test:coverage`가 실패하게 만든다.

## 관련 파일

- [x] `tests/unit/filters.test.ts` (쿼리 검증, 선택지 추출, URL 직렬화 왕복, 필터 적용, 정렬)
- [x] `tests/unit/adjacent-featured.test.ts` (이전/다음, 대표 선정)
- [x] `tests/unit/notion-block-parser.test.ts` (리치 텍스트, 블록 9종, 목록 묶기, 위험 주소, 미지원 집계, 픽스처 본문 통합)
- [x] `tests/unit/notion-block-tree.test.ts` (깊이·개수 한도, 페이지네이션, 하위 조회 실패)
- [x] `tests/unit/notion-pagination.test.ts`, `concurrency.test.ts`, `error-utils.test.ts`
- [x] `tests/helpers/project-factory.ts`, `tests/helpers/notion-block-factory.ts` (테스트 입력 팩토리)
- [x] `vitest.config.mts` (커버리지 임계값 추가)
- [x] 수정: `src/lib/utils/concurrency.ts` (동기 예외 슬롯 누수 수정, 아래 "발견 사항")
- [x] 참고(변경 없음): `src/lib/filters.ts`, `src/lib/utils/adjacent.ts`·`featured.ts`·`notion-pagination.ts`·`notion-block-parser.ts`·`notion-block-tree.ts`·`next-errors.ts`·`to-error.ts`, Task 024 픽스처

## 수락 기준

- [x] 정상·오류·경계·보안 케이스가 각 1개 이상
- [x] 블록 9종이 기대 내부 모델과 깊은 비교로 일치 (합성 입력 + 픽스처 본문 통합)
- [x] `javascript:`·`data:` 링크와 이미지가 링크·이미지로 변환되지 않음
- [x] 커버리지 임계값(라인 90%·분기 80%) 설정, 미달 시 실패함을 확인
- [x] 소스 변경은 `concurrency.ts` 1개 파일(동기 예외 슬롯 반환)뿐이고, 수정 전 소스에서는 새 테스트가 실패함을 확인
- [x] `npm run check-all`, `npm run build` 통과

## 구현 단계

- [x] 1. 테스트 입력 팩토리 (`makeProject`, 노션 블록·리치 텍스트 팩토리)
- [x] 2. `filters`: `parseFilterParams`, `extractLanguageOptions`, `searchParamsToRecord`↔`filtersToSearchParams` 왕복, `hasActiveFilters`, `filterProjects`, `sortProjects`
- [x] 3. `findAdjacentProjects`(정렬 기준이 `sortProjects`와 동일함을 끝까지 따라가며 확인), `pickFeaturedProjects`
- [x] 4. `notion-block-parser`, `notion-block-tree`, `notion-pagination`, `concurrency`, `next-errors`, `to-error`
- [x] 5. 커버리지 임계값 설정, 일부 테스트만 실행해 미달 시 실패 확인
- [x] 6. 소스를 일부러 깨뜨려 테스트가 잡는지 시험(변조 15종), 결과 기록
- [x] 7. 발견한 `createLimiter` 결함 수정(사용자 결정) + `it.todo`를 실제 테스트 3개로 전환, 수정 전 소스에서 실패하는지 확인

## 테스트 체크리스트 (자동화: Vitest)

**filters (F003)**

- [x] 정상: 상태 6종 인정, 언어 단일·반복·쉼표 구분, 필터 단독·조합(AND)·언어 OR 결과 id와 순서가 기대값과 일치
- [x] 오류: 허용되지 않은 상태(`__proto__` 포함)·언어·빈 조각이 예외 없이 무시됨, 첫 값이 잘못된 배열은 뒤의 유효한 값으로 대체하지 않음
- [x] 경계: 키워드 50자 유지·51자 자르기·5,000자, 이모지 50개 유지(서로게이트 쌍 비분할), 빈 배열·0건 결과, 공백뿐인 키워드, 한글 조합형(NFD)·완성형(NFC) 동치
- [x] 경계: 해석 불가·빈 수정일은 가장 오래된 것으로 취급, 시간대 표기가 달라도 같은 시각이면 제목 순, 입력 순서와 무관한 안정 정렬, 원본 불변
- [x] 보안: 키워드의 HTML·정규식 특수문자는 문자열 그대로 비교(예외 없음), 허용 목록 밖 언어 무시, 제목·요약 밖 필드(핵심 성과)는 검색하지 않음
- [x] 왕복: 조건 → URL → 조건이 한글·특수문자·쉼표·이모지에서도 동일

**adjacent·featured (F004·F005)**

- [x] 이전/다음: 중간·첫·마지막·1건·빈 목록·미존재 id, 입력 순서 무관·원본 불변, 공개 해제 항목 건너뜀, 수정일 동일 시 제목 순
- [x] 정렬 일치: 이전/다음을 끝까지 따라간 순서가 `sortProjects` 결과와 동일 (해석 불가 날짜 포함)
- [x] 대표: 대표만 최신순·N건 초과 시 최신 N건·대표 0건이면 전체 최신 N건, `limit` 0·음수, 안정 정렬, 원본 불변

**notion-block-parser·tree·pagination·concurrency (F004)**

- [x] 리치 텍스트: 굵게·기울임·코드 조합, 꺼진 주석은 키 없음, 취소선·밑줄 버림, 빈 조각 건너뜀, http·https·mailto 유지
- [x] 블록 9종(제목 3단계·문단·목록·할 일·코드·이미지·인용·콜아웃·구분선·표): 깊은 비교, 선택 키(`children`·`icon`·`caption`)는 값이 있을 때만 생김
- [x] 목록 묶기: 연속 항목 묶음·목록 id=첫 항목 id·글머리↔번호 분리·다른 블록이 끼면 분리·할 일 ☑/☐ 접두·3단계 중첩
- [x] 자식·미지원: 문단·제목의 자식은 같은 수준으로 이어 붙임, 미지원 블록은 종류 기록, 미지원 블록의 하위 내용은 변환하지 않음
- [x] 보안: `javascript:`·`data:`·`vbscript:`·`file:`·`ftp:`·상대 경로·해석 불가 링크는 글자만 남김, 같은 주소의 이미지는 `unsupported(image(unsafe-url))`, 변환 결과에 노션 원본 필드가 섞이지 않음
- [x] `countUnsupported`: 종류별 집계, 종류 없음 → `unknown`, 목록 항목·인용·콜아웃 하위(중첩 포함)
- [x] 트리 한도 경계: 깊이 N-1/N/N+1, 개수 N-1/N, 한도 0, 실제 설정값(`MAX_BLOCK_DEPTH`)보다 깊은 본문, `type` 없는 부분 객체는 개수에 세지 않음
- [x] 트리 조회: 100건 초과 목록 커서 조회, 하위가 없거나 렌더링 대상이 아닌 블록은 추가 조회 안 함, 형제 하위 조회 병렬 시작, 하위·루트 조회 실패는 오류를 그대로 전달
- [x] `collectAllPages`: 단일·다중 페이지·100/101건 경계·`has_more`/`next_cursor` 불일치 시 중단·직렬 조회·최대 페이지 N 허용/N+1 거절·기본 50페이지·조회 실패 전파
- [x] `createLimiter`: 입력 검증(0·음수·소수·NaN·Infinity), 동시 실행 상한 유지, 상한 N/N+1 경계, 상한 1 순서 보장, 실패해도 대기열 진행·슬롯 반환, 제한기별 독립
- [x] `createLimiter` 동기 예외: 호출자에게 거절로 전달·이후 작업 실행, 상한만큼 연속으로 던져도 계속 동작, 대기열 안의 작업이 던져도 뒤 작업 진행 (회귀 방지, 시간 제한 500ms로 빠르게 실패)

## 테스트 결과

실행일 2026-12-04, Vitest 5.1.2.

- `npm run test`: **15개 파일 283개 통과** (Task 025까지 134개 → 이번에 추가 149개, todo 없음)
- 커버리지(대상: `src/lib/filters.ts`, `src/lib/utils/**` 14개 파일): **라인 100%(305/305), 분기 98.09%(257/262), 함수 100%**
  - 파일별 분기 100%가 아닌 곳: `notion-parser.ts` 92.85%, `notion-block-parser.ts` 98.85% (도달할 수 없는 방어 분기, Task 025 기록 참고)
- 임계값(라인 90%·분기 80%): 전체 실행 시 통과. 테스트 일부(`filters`·`safe-url`)만 실행하면 라인 17.37%·분기 16.41%로 **종료 코드 1, `does not meet global threshold` 오류**로 실패함을 확인
- `npm run check-all`·`npm run build` 통과 (`src/` 변경은 `concurrency.ts` 1개 파일)

### 테스트가 실제로 잡는지 시험 (소스 변조 후 즉시 원복, 15종 모두 검출)

| 변조                                                   | 결과     |
| ------------------------------------------------------ | -------- |
| 필터: 언어 OR → AND (`some` → `every`)                 | 3개 실패 |
| 정렬: 제목 보조 정렬 제거                              | 3개 실패 |
| 쿼리: 허용 언어 검사 제거 (보안)                       | 2개 실패 |
| 키워드: 코드 포인트 대신 UTF-16 단위로 자르기          | 1개 실패 |
| 대표: 대표 0건일 때 전체 대체 제거                     | 1개 실패 |
| 인접: 이전/다음 인덱스 뒤바꿈                          | 5개 실패 |
| 페이지네이션: 최대 페이지 경계 `<` → `<=`              | 2개 실패 |
| 동시성: 상한 `<` → `<=` (상한 초과 허용)               | 3개 실패 |
| 트리: 깊이 경계 `>=` → `>`                             | 4개 실패 |
| 트리: 개수 경계 `<= 0` → `< 0`                         | 3개 실패 |
| 변환: 링크 프로토콜 검사 제거 (보안)                   | 2개 실패 |
| 변환: 이미지 주소 검사 제거 (보안)                     | 5개 실패 |
| 변환: 번호/글머리 목록을 한 목록으로 합침              | 4개 실패 |
| 집계: 콜아웃 하위 집계 제거                            | 1개 실패 |
| 오류 판별: `startsWith('NEXT_')` → `includes('NEXT_')` | 1개 실패 |

## 발견 사항 (수정 완료)

**`createLimiter`: 작업이 동기 예외를 던지면 슬롯이 영구히 반환되지 않았다** (`src/lib/utils/concurrency.ts`)

- 원인: `run` 안에서 `running += 1` 뒤에 `task()`를 호출하는데, `task()`가 Promise를 반환하기 전에 던지면 `.finally(next)`가 연결되지 않아 `running`이 줄지 않았다.
- 재현(실험): 상한 1에서 `() => { throw new Error() }` 작업 1건을 넣은 뒤 다음 작업을 넣으면 영원히 대기했다.
- 영향: 현재 호출처(`src/lib/notion.ts`의 `limitNotion`)는 모두 비동기 SDK 호출이라 실제 발생 가능성은 낮았다. 다만 이 제한기가 모든 노션 호출의 공용 관문이라, 동기 예외가 생기면 슬롯이 하나씩 새서 결국 모든 노션 호출이 멈추는 구조였다.
- 처리(사용자 결정: 지금 수정): `task()` 호출을 try/catch로 감싸 동기 예외를 거절된 Promise로 바꾼다. `Promise.resolve().then(task)` 방식은 작업 시작이 한 틱 늦어지므로 쓰지 않았고, 동기 시작 시점은 그대로다.
- 검증: 수정 전 원본 소스(`git checkout`)로 되돌려 새 테스트를 돌리면 3개가 모두 `시간 초과: 슬롯이 반환되지 않았습니다`로 실패하고, 수정본에서는 `concurrency.test.ts` 12개가 모두 통과한다. 수정 후 `it.todo`는 실제 테스트 3개로 바뀌었다.

## 알려진 한계

- 임계값은 대상 14개 파일의 **합산 기준**이다. 한 파일이 0%여도 다른 파일이 높으면 통과할 수 있으므로, 새 순수 함수를 `utils`에 추가할 때는 테스트도 함께 추가한다(`perFile` 임계값은 후속 검토).
- `env.ts`·`image-hosts.ts`는 커버리지 대상 밖이지만 Task 025에서 테스트는 작성했다. 대상 확장은 필요 시 `vitest.config.mts`의 `include`만 늘리면 된다.
- 로드맵 본문은 설정 파일을 `vitest.config.ts`로 적었으나, 패키지가 CommonJS라 Task 024에서 `vitest.config.mts`로 정했다. 임계값도 `.mts`에 있다.

## 변경 사항 요약

- **추가**: `tests/unit/filters.test.ts`, `adjacent-featured.test.ts`, `notion-block-parser.test.ts`, `notion-block-tree.test.ts`, `notion-pagination.test.ts`, `concurrency.test.ts`, `error-utils.test.ts`, `tests/helpers/project-factory.ts`, `tests/helpers/notion-block-factory.ts`, 이 작업 파일
- **수정**: `vitest.config.mts`(커버리지 `thresholds` 추가), `src/lib/utils/concurrency.ts`(동기 예외 슬롯 반환, +9/-1줄), `docs/ROADMAP.md`(Task 026 완료 표시)
- 그 밖의 `src/` 변경 없음
