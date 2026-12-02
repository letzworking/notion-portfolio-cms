# Task 003: 전체 라우트 및 상태 파일 골격 완성

> 기준: `docs/ROADMAP.md` Phase 1 / 예상 0.5일 / 관련 기능: F013, F014

## 개요

`/projects/[id]`, 로딩·에러·404 상태 파일, `/api/revalidate` 스텁, `sitemap`·`robots` 골격을 만들어 모든 라우트가 응답하는 상태로 만든다. 실제 UI·로직은 이후 Task에서 구현한다.

## 관련 파일

- [x] `src/app/projects/[id]/page.tsx` (params Promise 처리, 플레이스홀더)
- [x] `src/app/projects/[id]/loading.tsx`
- [x] `src/app/projects/[id]/error.tsx` (`'use client'`)
- [x] `src/app/projects/[id]/not-found.tsx`
- [x] `src/app/projects/loading.tsx`
- [x] `src/app/projects/error.tsx` (`'use client'`)
- [x] `src/app/api/revalidate/route.ts` (POST 501 스텁, 로직은 Task 017)
- [x] `src/app/sitemap.ts`, `src/app/robots.ts` (빈 골격, 내용은 Task 020)
- [x] `src/components/layout/nav-link.tsx` (활성 링크 표시)
- [x] `src/components/layout/header.tsx` (홈/프로젝트 NavLink 적용)

## 수락 기준

- [x] `params`를 `Promise`로 받아 `await` 한다
- [x] `error.tsx`는 `'use client'`이며 스택·내부 정보를 노출하지 않는다
- [x] `POST /api/revalidate`가 501을 반환한다
- [x] Header 네비게이션(홈/프로젝트)에 현재 경로 활성 상태가 표시된다
- [x] `npm run check-all` 통과 (포맷 적용 후 전체 통과)
- [x] `npm run build` 통과

## 구현 단계

- [x] 1. 상세 라우트 page·loading·error·not-found 생성
- [x] 2. 목록 loading·error 생성
- [x] 3. `api/revalidate` 501 스텁 생성
- [x] 4. `sitemap.ts`·`robots.ts` 빈 골격 생성
- [x] 5. Header 활성 링크(`NavLink`) 적용
- [x] 6. `npm run check-all`, `npm run build` 실행 (포맷 정리 후 check-all 전체 통과)
- [x] 7. Playwright MCP 스모크 테스트 수행 및 결과 기록 (별도 태스크)

## 테스트 체크리스트 (Playwright MCP)

- [x] `/` 접근 시 홈 플레이스홀더 렌더링
- [x] `/projects` 접근 시 목록 플레이스홀더 렌더링
- [x] `/projects/any-id` 접근 시 상세 플레이스홀더 렌더링 (id 표시)
- [x] `/없는-경로` 접근 시 전역 404 렌더링 (상태 코드 404)
- [x] 헤더 홈/프로젝트 링크 이동 및 활성 상태(`aria-current="page"`) 표시
- [x] 다크모드 토글 동작 및 새로고침 후 유지
- [x] 콘솔 에러 0건
- [x] `POST /api/revalidate` 501 응답
- [x] `/sitemap.xml`, `/robots.txt` 응답 확인

## 테스트 결과

### Playwright MCP 스모크 테스트 (2026-11-30)

환경: `npm run dev`(Turbopack), `.env.local` 없음. 현재 라우트가 `env.ts`를 import하는 노션 서비스를 쓰지 않아 환경변수 없이 기동·렌더링됨.

| 항목                     | 결과       | 확인 내용                                                                                                  |
| ------------------------ | ---------- | ---------------------------------------------------------------------------------------------------------- |
| `/`                      | 통과       | 히어로 h1, "대표 프로젝트" 영역 플레이스홀더 렌더링                                                        |
| `/projects`              | 통과       | h1 "프로젝트" 렌더링                                                                                       |
| `/projects/any-id`       | 통과       | h1 "프로젝트 상세", 본문에 id(`any-id`) 표시, HTTP 200                                                     |
| `/없는-경로`             | 통과       | 전역 404 화면, HTTP 404                                                                                    |
| 헤더 링크 이동·활성 표시 | 통과       | 홈↔프로젝트 클릭 이동, 현재 경로 링크에만 `aria-current="page"`, `/projects/any-id`에서도 "프로젝트" 활성 |
| 다크모드                 | 통과       | 토글 메뉴에서 "다크" 선택 시 `html.dark`, localStorage `theme=dark`, 새로고침 후 유지                      |
| 콘솔 에러                | 통과       | 페이지 자체 에러 0건. 검증용 fetch(501·404·405)의 네트워크 로그와 404 페이지 이동 시 리소스 로그만 있음    |
| `POST /api/revalidate`   | 통과       | 501, 본문 `{"error":"아직 구현되지 않았습니다."}`                                                          |
| `GET /api/revalidate`    | 통과(추가) | 405                                                                                                        |
| `/sitemap.xml`           | 통과       | 200, 빈 urlset                                                                                             |
| `/robots.txt`            | 통과       | 200, `User-Agent: *` / `Allow: /`                                                                          |

재테스트: 없음 (전 항목 1회차 통과).

### 정적 검사

- `npm run typecheck`, `npm run lint`: 통과
- `npm run build`: 통과 (`/api/revalidate`, `/projects/[id]`는 동적, `/robots.txt`·`/sitemap.xml`는 정적)
- `npm run format:check`: 처음에는 `.mcp.json`, `docs/ROADMAP.md`, `shrimp-rules.md` 3개 파일에서 실패 → `prettier --write` 적용 후 통과 (`check-all` 전체 통과 확인)

### 발견 사항 (Task 003 범위 외)

- 전역 `not-found.tsx`가 자체 `<main>`을 가져 레이아웃의 `<main>` 안에 `main`이 중첩됨 → Task 009(404 UI) 또는 Task 021(접근성)에서 정리
- `docs/ROADMAP.md` 기준 Task 004 전까지는 `.env.local`이 없어도 동작하지만, 노션 서비스를 import하는 Task 010 이후에는 필수
