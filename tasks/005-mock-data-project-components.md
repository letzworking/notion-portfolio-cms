# Task 005: 더미 데이터·어댑터 및 공통 프로젝트 컴포넌트 구현

> 기준: `docs/ROADMAP.md` Phase 2 / 예상 1~1.5일 / 관련 기능: F002, F012, F015 / 상태: 완료

## 개요

노션 연동 전에 화면을 만들 수 있도록 `Project` 타입을 따르는 더미 데이터와, 실서비스(`project.service`)와 같은 시그니처의 어댑터, 카드·그리드·배지·빈 상태·스켈레톤 컴포넌트를 만든다. Phase 3에서 페이지의 import 경로만 바꾸면 실데이터로 전환된다.

## 관련 파일

- [x] `src/lib/mock/projects.ts`: 가상 프로젝트 10건
- [x] `src/lib/mock/project-adapter.ts`: `getProjects`/`getProjectById`/`getFeaturedProjects` (서비스와 동일 시그니처)
- [x] `src/components/project/project-card.tsx`
- [x] `src/components/project/project-grid.tsx`
- [x] `src/components/project/status-badge.tsx`
- [x] `src/components/project/language-badge.tsx`, `tech-stack-badge.tsx`
- [x] `src/components/project/empty-state.tsx`
- [x] `src/components/project/project-card-skeleton.tsx`
- [x] `public/mock/cover-ai.svg`, `cover-learning.svg`, `cover-prompt.svg`: 더미 대표 이미지
- [x] `src/app/globals.css`: 진행 상태 색상 토큰 `--status-*` 추가, 라이트 `--muted-foreground` 명도 조정
- [x] `src/lib/format.ts`: 사용처 없는 견적서 잔재 `formatCurrency`·`sanitizeFilename` 삭제 (사용자 승인)

## 수락 기준

- [x] 어댑터가 `project.service`와 같은 시그니처(`getProjects(): Promise<Project[]>`, `getProjectById(id): Promise<Project | null>`, `getFeaturedProjects(limit = 6): Promise<Project[]>`)를 가진다
- [x] 더미 데이터가 모든 상태값, 언어 0~5개, 이미지 유/무, 링크 0~2개, 긴 제목, 빈 요약을 포함한다
- [x] 그리드가 모바일 1열 / 태블릿 2열 / 데스크톱 3열이다
- [x] 이미지가 없으면 플레이스홀더를 보이고, 이미지가 있으면 `next/image`로 `alt`와 함께 렌더링한다
- [x] 라이트/다크 모드 모두 텍스트 명도 대비가 WCAG AA(4.5:1) 이상이다
- [x] `npm run check-all`, `npm run build` 통과

## 구현 단계

- [x] 1. 상태 색상 토큰 추가 (`globals.css`)
- [x] 2. 더미 이미지·더미 데이터·어댑터 작성
- [x] 3. 배지 3종, EmptyState, ProjectCard, ProjectGrid, ProjectCardSkeleton 작성
- [x] 4. 견적서 잔재 함수 삭제
- [x] 5. `/projects`에 임시 렌더링 후 Playwright MCP 테스트 (테스트 후 원복)
- [x] 6. 명도 대비 측정 후 `--muted-foreground` 조정
- [x] 7. `check-all`, `build` 통과

## 테스트 체크리스트 (Playwright MCP)

- [x] 1280px 3열, 768px 2열, 375px 1열
- [x] 가로 스크롤 없음 (375/768/1280)
- [x] 이미지 없는 카드의 플레이스홀더, 이미지 있는 카드의 `img[alt]`
- [x] 긴 제목 2줄 말줄임, 언어·기술 스택 초과분 `+N` 표시
- [x] 빈 요약 안내 문구
- [x] 6개 진행 상태 배지 렌더링, 색상 구분
- [x] 목록 정렬: 최근 수정일 내림차순
- [x] 라이트/다크 스크린샷 비교
- [x] 라이트/다크 명도 대비 측정
- [x] 키보드 Tab 포커스 링 표시, Enter로 상세 이동
- [x] EmptyState·스켈레톤 렌더링 (`role=status`, 스켈레톤 `aria-hidden`)
- [x] 콘솔 에러·경고 0건

## 테스트 결과 (2026-11-30)

임시로 `/projects`에 더미 그리드·빈 상태·스켈레톤을 렌더링해 테스트하고 원복했다.

| 항목                  | 결과                                                                                                 |
| --------------------- | ---------------------------------------------------------------------------------------------------- |
| 열 수                 | 1280px 3열 / 768px 2열 / 375px 1열, 가로 스크롤 없음                                                 |
| 카드 10건             | 최근 수정일 내림차순 (문서 요약 → 회의록 → 요약 없음 → AI 학습 …)                                    |
| 플레이스홀더 / 이미지 | 이미지 없는 7건은 플레이스홀더, 이미지 있는 3건은 `alt="{제목} 대표 이미지"`                         |
| 긴 제목               | `line-clamp-2`로 잘림 확인, 같은 줄 카드 높이 동일                                                   |
| `+N` 요약             | 언어 5개 → `+2`, 기술 스택 8개 → `+5`, 4개 스택 → `+1`                                               |
| 빈 요약               | "요약이 없습니다." 표시                                                                              |
| 키보드                | Tab 5회째 첫 카드 링크에 `:focus-visible` + 링 표시, 접근 가능한 이름은 카드 제목, Enter로 상세 이동 |
| EmptyState / 스켈레톤 | `role=status`, 아이콘 `aria-hidden`, 스켈레톤 3개 `aria-hidden`, 높이가 실제 카드와 유사             |
| 제목 계층             | h1 → h2 (카드 제목 `headingLevel=2`)                                                                 |
| 콘솔                  | 에러 0건, 경고 0건                                                                                   |

### 명도 대비 (WCAG AA 4.5:1)

| 항목                   | 라이트                                            | 다크        |
| ---------------------- | ------------------------------------------------- | ----------- |
| 상태 배지 6종          | 5.78 ~ 6.32                                       | 4.82 ~ 5.77 |
| 개발언어 배지          | 9.05                                              | 9.69        |
| 기술 스택 배지         | 5.31                                              | 7.64        |
| 보조 텍스트(요약·날짜) | 카드 5.59 / 본문 5.18 / muted 배경 4.77 (조정 후) | 6.53        |

- 조정 전 라이트 보조 텍스트는 4.36(카드 위)으로 AA에 못 미쳐 `--muted-foreground`를 `oklch(0.5591 …)` → `oklch(0.44 …)`로 낮췄다. 0.5로 한 번 낮췄을 때도 본문 배경 위에서 4.05로 부족해 0.44로 재조정했다.

### 정적 검사

- `npm run check-all`: 통과 / `npm run build`: 통과

## 발견 사항 / 후속 처리

- **테마 `--destructive`가 초록 계열**(oklch hue 156). 에러 UI에 destructive 색을 쓰면 초록으로 보임 → Task 009에서 에러 표시 색 처리 시 확인 필요
- **본문 글꼴이 세리프로 보임**: `globals.css`의 `--font-sans`가 `Libre Baskerville, serif`라서 `layout.tsx`의 Noto Sans KR 변수가 `font-sans`에 연결되지 않음 (스크린샷에서 확인). 의도 여부 확인 필요 → Task 021·022 이전에 결정
- 같은 SVG를 두 카드가 쓰면 dev 모드에서 `priority` 경고(LCP)가 나타나는 오탐이 있어 카드마다 다른 더미 이미지를 사용
- 실데이터 전환 시 노션 이미지 도메인을 `next.config.ts`의 `images.remotePatterns`에 등록해야 함 (Task 014). 로드 실패 시 대체 표시는 클라이언트 컴포넌트가 필요하므로 Task 014·018에서 처리
- `ProjectCard`는 현재 서버 컴포넌트이며 `핵심 성과`(`highlight`)는 카드에 표시하지 않음 (상세에서 표시, Task 008)

## 변경 사항 요약

- 신규: `src/lib/mock/{projects,project-adapter}.ts`, `src/components/project/*` 7종, `public/mock/*.svg` 3종
- 수정: `src/app/globals.css` (상태 토큰 6종 + 라이트 보조 텍스트 명도), `src/lib/format.ts` (잔재 함수 2개 삭제)
