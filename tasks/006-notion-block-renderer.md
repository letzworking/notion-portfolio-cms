# Task 006: 노션 블록 렌더러 공통 모듈 구현 (F004)

> 기준: `docs/ROADMAP.md` Phase 2 / 예상 1.5~2일 / 관련 기능: F004, F015 / 상태: 완료

## 개요

노션 페이지 본문을 화면에 그리는 공통 렌더러를 만든다. **결정(오픈 이슈 2): 자체 블록 렌더러** (2026-11-30). 필요한 9종만 지원해 번들·의존성을 최소화하고, 노션 원본 객체가 아닌 내부 블록 모델(`types/block.ts`)만 입력으로 받는다. 노션 블록 → 내부 모델 변환은 Task 014의 서비스 계층이 맡는다.

## 관련 파일

- [x] `src/types/block.ts`: 블록 판별 유니온(9종 + `unsupported`), `RichText` 조각 모델
- [x] `src/components/notion/notion-blocks.tsx`: 재귀 렌더러 `NotionBlocks` (제목·문단·목록·인용·콜아웃·구분선)
- [x] `src/components/notion/rich-text.tsx`: 리치 텍스트(굵게·기울임·코드·링크), 링크 프로토콜 검사 `isSafeHref`
- [x] `src/components/notion/code-block.tsx`, `image-block.tsx`, `table-block.tsx`
- [x] `src/lib/mock/blocks.ts`: 더미 본문 3종 (전체 / 미지원만 / 짧은 본문)
- [x] `src/lib/mock/project-adapter.ts`: `getProjectBlocks(id)` 추가 (Phase 3 서비스와 같은 시그니처)

## 수락 기준

- [x] 지원 블록 9종이 올바른 시맨틱 요소로 렌더링된다 (`h1~h3`, `ul/ol`, `pre>code`, `blockquote`, `hr`, `table`, `img[alt]`, 콜아웃 `aside[role=note]`)
- [x] 목록 3단 중첩이 재귀로 렌더링되고 단계별로 기호가 달라진다
- [x] 미지원 블록·빈 문단·빈 배열은 아무것도 그리지 않고 페이지가 깨지지 않는다
- [x] 외부 링크는 새 탭 + `rel="noopener noreferrer"`, `javascript:` 같은 위험한 링크는 링크로 렌더링하지 않는다
- [x] 코드 블록은 모바일에서 가로 스크롤된다 (페이지 가로 스크롤 없음)
- [x] 라이트/다크 모드 모두 텍스트 명도 대비 AA(4.5:1) 이상
- [x] `npm run check-all`, `npm run build` 통과

## 구현 단계

- [x] 1. 오픈 이슈 2 결정 확인 (자체 렌더러)
- [x] 2. 블록 모델(`types/block.ts`) 정의
- [x] 3. 리치 텍스트·코드·이미지·표 컴포넌트 작성
- [x] 4. 재귀 렌더러 작성 (목록 단계별 기호, 제목 오프셋, 깊이 제한)
- [x] 5. 더미 블록과 `getProjectBlocks` 어댑터 작성
- [x] 6. `/projects`에 임시 렌더링 후 Playwright MCP 테스트 (테스트 후 원복)
- [x] 7. `check-all`, `build` 통과

## 설계 메모

- **제목 수준 오프셋** `headingOffset`: 기본 0이면 노션 H1→`h1`. 상세 페이지에는 이미 프로젝트명 `h1`이 있으므로 Task 008에서 `headingOffset={1}`(H1→h2, H2→h3, H3→h4)로 사용한다. 시각 크기는 태그와 무관하게 원래 노션 수준을 따른다.
- **목록 묶음은 변환 단계 책임**: 노션은 목록 항목이 개별 블록이므로, Task 014 변환기가 연속된 같은 종류 항목을 `ListBlock` 하나로 묶어 넘긴다.
- **표는 직접 마크업**: `components/ui/table.tsx`가 `'use client'`라서, 정적인 표가 클라이언트 번들을 늘리지 않도록 서버 컴포넌트로 직접 작성했다.
- **키보드 접근성**: 가로 스크롤되는 코드 블록과 표 영역은 `tabIndex=0` + 포커스 링을 두어 키보드로도 스크롤할 수 있다.
- **깊이 제한** `MAX_DEPTH = 8`: 비정상적으로 깊은 데이터가 와도 9단 이후는 그리지 않는다.
- **이미지 크기**: 원본 크기를 모르므로 1200×675 기준 + `h-auto w-full`로 표시한다. 노션 이미지 도메인은 `next.config.ts`의 `images.remotePatterns`에 등록해야 한다 (Task 014).

## 테스트 체크리스트 (Playwright MCP)

- [x] 지원 블록 9종 시맨틱 요소 확인
- [x] 3단 중첩 목록 (ul·ol) 깊이와 기호
- [x] 미지원 블록이 섞인 본문, 미지원만 있는 본문, 빈 배열
- [x] 주석 조합 (굵게+기울임, 굵은 링크, 코드 링크), 줄바꿈 보존
- [x] 링크 속성 (`target`, `rel`), 위험한 `javascript:` 링크 차단
- [x] 제목 오프셋, 깊은 중첩 방어
- [x] 375px에서 코드 블록 가로 스크롤, 페이지 가로 스크롤 없음
- [x] 키보드 포커스 (코드 블록, 표 영역)
- [x] 라이트/다크 명도 대비, 라이트/다크 스크린샷
- [x] 콘솔 에러 0건

## 테스트 결과 (2026-11-30)

임시로 `/projects`에 렌더링해 테스트하고 원복했다.

| 항목                  | 결과                                                                                                                                                                                                                                                    |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 시맨틱 요소           | `h1` 1 / `h2` 3 / `h3` 1, `ul` 4 / `ol` 3, `pre>code` 1(언어 라벨 `typescript`), `blockquote` 1, `hr` 1, `table` 1 (`thead th[scope=col]` 4, `tbody th[scope=row]` 2), `img[alt]` 1 (alt·캡션 정상), 콜아웃 `aside[role=note]` 1 (아이콘 `aria-hidden`) |
| 빈 문단 / 미지원 블록 | 빈 문단 0개 렌더링, `toggle`·`to_do` 미렌더링                                                                                                                                                                                                           |
| 3단 중첩 목록         | ul: disc → circle → square, ol: decimal → lower-alpha → lower-roman                                                                                                                                                                                     |
| 주석                  | `strong` 5, `em` 2, 인라인 `code` 3, 굵은 링크 = `a > strong`, 코드 링크 = `a > code`                                                                                                                                                                   |
| 링크                  | 안전한 링크 4개 모두 `target="_blank"` + `rel="noopener noreferrer"`, `javascript:alert(1)`은 링크가 아닌 일반 텍스트로만 표시                                                                                                                          |
| 줄바꿈                | `white-space: pre-wrap`으로 두 줄 표시                                                                                                                                                                                                                  |
| 제목 오프셋 1         | H1→`h2`(30px), H2→`h3`(24px), H3→`h4`(20px)                                                                                                                                                                                                             |
| 빈 배열 / 미지원만    | DOM 0개 (빈 컨테이너 없음)                                                                                                                                                                                                                              |
| 14단 중첩             | 9단에서 안전하게 중단 (오류 없음)                                                                                                                                                                                                                       |
| 375px                 | 코드 블록 `scrollWidth 975 > clientWidth 326`로 가로 스크롤, 페이지 가로 스크롤 없음, 이미지 뷰포트 안                                                                                                                                                  |
| 키보드                | Tab으로 코드 블록·표 영역에 `:focus-visible` + 링 표시                                                                                                                                                                                                  |
| 콘솔                  | 에러 0건, 경고 0건 (풀페이지 스크린샷 직후 나타나는 LCP `priority` 경고는 뷰포트 확장으로 생기는 측정 부산물이며 일반 로드에서는 없음)                                                                                                                  |

### 명도 대비 (WCAG AA 4.5:1)

| 요소                                    | 라이트 | 다크  |
| --------------------------------------- | ------ | ----- |
| 본문·링크·목록                          | 8.39   | 11.63 |
| 인라인 코드·콜아웃·코드 블록·표 제목 행 | 7.72   | 10.96 |
| 표 제목 열                              | 8.05   | 11.30 |
| 코드 언어 라벨                          | 6.17   | 7.38  |
| 이미지 캡션                             | 6.71   | 7.83  |

### 정적 검사

- `npm run check-all`: 통과 / `npm run build`: 통과

## 발견 사항 / 후속 처리

- Task 014: 노션 → 내부 블록 변환 시 연속 목록 항목 묶기, 미지원 블록은 `unsupported`로 변환하거나 생략(로그), 이미지 캡션을 `alt`로 사용, 원격 이미지 도메인 등록
- Task 008: 상세 페이지에서 `NotionBlocks`에 `headingOffset={1}` 사용, `getProjectBlocks(id)` 어댑터 경유 (본문 경계 케이스: `0001` 전 종류 / `0003` 미지원만 / `0009` 본문 없음)
- 이미지·코드·표 영역이 매우 길 때의 모바일 UX 개선(복사 버튼, 코드 하이라이트)은 MVP 범위 밖

## 변경 사항 요약

- 신규: `src/types/block.ts`, `src/components/notion/*` 5개, `src/lib/mock/blocks.ts`
- 수정: `src/lib/mock/project-adapter.ts` (`getProjectBlocks` 추가)
