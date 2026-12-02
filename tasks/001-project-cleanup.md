# Task 001: 견적서 코드 정리 및 프로젝트 초기화

> 기준: `docs/ROADMAP.md` Phase 1 / 예상 0.5~1일 / 상태: 완료
> 골격 Task 예외 적용: `check-all`·`build` 통과로 판정, Playwright MCP 스모크 테스트는 Task 003에서 수행

## 개요

견적서 시스템 코드·의존성·환경변수를 제거하고, 포트폴리오 CMS의 공통 레이아웃과 플레이스홀더 페이지만 남긴다. 구현은 starter-cleaner 초기화 작업 커밋(`e31e964`, `13d5913`, `6d0caf5`, `124730c`, `05500d4`)에서 이미 반영되어 있어, 이 작업 파일은 사후 검증 결과를 기록한다.

## 관련 파일

- [x] 제거: `app/admin`, `app/(auth)`, `app/invoice`, `api/generate-pdf`, `components/invoice`, `components/pdf`, `lib/auth`, `middleware.ts`
- [x] 제거: `@react-pdf/renderer`, `jose` 의존성 및 관리자 환경변수
- [x] 유지: `src/components/layout/{header,footer,container}.tsx`, `theme-provider`, `theme-toggle`
- [x] 유지: `src/app/page.tsx`, `src/app/projects/page.tsx`, `src/app/not-found.tsx`

## 수락 기준

- [x] 견적서 관련 코드·의존성·환경변수 제거
- [x] 공통 레이아웃(Header/Footer/Container)과 다크모드 토글 유지
- [x] 홈(`/`)·`/projects` 플레이스홀더, 전역 `not-found.tsx` 구성
- [x] `npm run check-all` 통과
- [x] `npm run build` 통과

## 구현 단계

- [x] 1. 견적서 라우트·컴포넌트·인증 코드 제거
- [x] 2. `@react-pdf/renderer`·`jose` 및 관리자 환경변수 정리
- [x] 3. 견적서 문서는 git 이력으로 이관 후 삭제
- [x] 4. 공통 레이아웃·다크모드 토글 유지, 플레이스홀더 페이지 구성
- [x] 5. `check-all`·`build` 통과 확인 (2026-11-30 재검증)

## 테스트 체크리스트

골격 Task 예외로 Playwright MCP 테스트는 없음. 화면 스모크 테스트는 `003-route-skeleton.md`에서 수행.

- [x] 견적서 잔재 검색 0건
- [x] `npm run check-all` 통과
- [x] `npm run build` 통과

## 테스트 결과 (2026-11-30 재검증)

| 항목                                                                                                                                                                                            | 결과                        |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| 제거 대상 8개(`middleware.ts`는 루트·src 2곳 확인, `app/admin`, `app/(auth)`, `app/invoice`, `api/generate-pdf`, `components/invoice`, `components/pdf`, `lib/auth`, `middleware.ts`) 존재 여부 | 모두 없음                   |
| `src`·`package.json`·`.env.local.example`·`vercel.json`·`next.config.ts`에서 `invoice`/`견적`/`react-pdf`/`jose`/`ADMIN_`/`generate-pdf` 검색                                                   | 0건                         |
| `package.json`의 `@react-pdf/renderer`·`jose`                                                                                                                                                   | 없음                        |
| `npm run check-all` (typecheck·lint·format:check)                                                                                                                                               | 통과                        |
| `npm run build`                                                                                                                                                                                 | 통과 (9개 정적 페이지 생성) |

## 변경 사항 요약

- 코드 변경 없음(사후 검증). 견적서 정리는 커밋 이력(`e31e964` 등)에서 확인할 수 있다.
