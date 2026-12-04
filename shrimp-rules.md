# 프로젝트 개발 규칙 (AI Agent 전용)

## 프로젝트 개요

- 노션 포트폴리오 전용 DB('포트폴리오 프로젝트')를 CMS로 사용하는 AI 프로젝트 포트폴리오 사이트 (상세: `docs/PRD.md`, 진행 계획: `docs/ROADMAP.md` — 현재 활성 로드맵 v2. MVP 기록 `docs/roadmap/ROADMAP_v1.md`는 Task 001~023 이력이며 미완료 Task 023(배포)만 여기서 관리)
- 스택: Next.js 15.5.3 (App Router + Turbopack), React 19.1.0, TypeScript 5, TailwindCSS v4, shadcn/ui (new-york), `@notionhq/client` v5
- MVP 라우트: `/`, `/projects`, `/projects/[id]`, `/api/revalidate`(Task 017), `sitemap.ts`/`robots.ts`(Task 020)
- MVP 제외: 관리자 화면·인증·방문 통계·다국어·문의 폼
- 견적서 시스템은 정리 완료. 견적서 문서는 git 이력에서만 확인

## 문서 우선순위 (충돌 시 위에서 아래 순)

1. `docs/PRD.md`
2. `docs/ROADMAP.md` (v1 Task 023 한정으로 `docs/roadmap/ROADMAP_v1.md`)
3. `CLAUDE.md`
4. `docs/guides/*.md`
5. 이 문서

## 디렉토리 규칙

| 경로                        | 용도                                                                                    |
| --------------------------- | --------------------------------------------------------------------------------------- |
| `src/app/`                  | 라우트 파일만 (`page`/`layout`/`loading`/`error`/`not-found`/`route`)                   |
| `src/components/ui/`        | shadcn/ui 생성물 — 직접 수정 금지                                                       |
| `src/components/layout/`    | Header, Footer, Container                                                               |
| `src/components/providers/` | Context 프로바이더 (`theme-provider`)                                                   |
| `src/components/project/`   | 프로젝트 카드·그리드·배지 (Task 005에서 생성)                                           |
| `src/components/notion/`    | 노션 블록 렌더러 (Task 006에서 생성)                                                    |
| `src/lib/services/`         | 노션 조회 서비스 (`*.service.ts`)                                                       |
| `src/lib/utils/`            | 변환·파서 (`notion-parser.ts`)                                                          |
| `src/types/`                | 도메인 타입 (`project.ts`, `notion.ts`)                                                 |
| `tests/unit/`               | Vitest 단위 테스트 `*.test.ts` (순수 함수·API 로직, 컴포넌트 테스트는 범위 외)          |
| `tests/e2e/`                | Playwright E2E `specs/<시나리오>/*.spec.ts`, 노션 스텁 서버 `notion-stub/`, 실행기·보조 |
| `tests/fixtures/`           | 노션 응답 픽스처 (단위·E2E 공용, 가짜 값만 사용)                                        |
| `tests/helpers/`            | 테스트용 팩토리·공통 도우미 (`@tests/*` 별칭)                                           |
| `.github/`                  | GitHub Actions 워크플로(`workflows/ci.yml`)·Dependabot 설정                             |
| `scripts/`                  | 운영 보조 스크립트 (Task 031에서 생성 예정, 현재 없음)                                  |
| `tasks/`                    | Task 작업 파일 `XXX-description.md`, 샘플 `000-sample.md`                               |

- 새 파일은 위 표의 경로에만 생성한다
- 파일명·폴더명은 kebab-case, 컴포넌트명은 PascalCase
- import는 `@/` 경로 별칭만 사용한다 (`../` 상대 경로 금지). 테스트에서 `tests/` 안의 파일은 `@tests/*`를 쓴다
- 단일 파일 300줄 초과 시 분할한다

## 코드 스타일

- Prettier 설정 준수: 스페이스 2칸, 세미콜론 없음, 작은따옴표, `trailingComma: es5`, `arrowParens: avoid`, 80자
- 변수명 camelCase, 함수명은 동사로 시작 (`getProjects`, `formatDate`)
- 주석·커밋 메시지·문서·사용자 노출 에러 메시지는 한국어, 식별자는 영어
- 공개 함수에는 한국어 JSDoc 작성 (`@param`, 설명)
- Props는 `interface`로 정의한다. 타입 없는 props 금지
- `any` 금지. 불가피하면 `// eslint-disable-next-line` + 사유 주석 (기존 `lib/notion.ts`의 `data_sources` 접근만 예외)

## Next.js 15 규칙

- Server Component가 기본. `useState`/`useEffect`/이벤트 핸들러가 필요한 최소 단위만 `'use client'`로 분리한다
- `params`, `searchParams`는 `Promise` 타입으로 받아 `await` 한다 (`cookies()`, `headers()`도 동일)
- `error.tsx`는 반드시 `'use client'`
- 동적 id 상세 라우트(`projects/[id]`)에는 `loading.tsx`를 두지 않는다. 해당 라우트나 **상위 segment의 `loading.tsx`**가 있으면 스트리밍이 먼저 시작되어 `notFound()`가 HTTP 200(소프트 404)으로 응답된다. 존재 여부는 먼저 `await`로 확인하고, 느린 데이터는 페이지 안에서 `<Suspense>`로 감싼다. 목록 페이지와 `loading.tsx`는 `projects/(list)/` 라우트 그룹에 두어 `[id]`를 감싸지 않게 한다
- **정적·ISR 페이지(홈, `projects/[id]`)의 본문 영역에는 `<Suspense>`를 쓰지 않는다**: 정적 HTML에 폴백(스켈레톤)이 보이고 실제 내용은 `<div hidden>`에 들어가 JS가 없는 크롤러에게 숨겨지며 id가 중복된다. 노션 조회 실패는 서버 컴포넌트에서 `try/catch`로 그 영역만 안내하고, Next 내부 제어 오류는 `isNextControlError`로 다시 던진다 (`featured-projects.tsx`, 상세 `ProjectBody`)
- 라우트 세그먼트 설정(`revalidate`)은 정적 리터럴만 허용되므로 상수를 import할 수 없다. 값은 `export const revalidate = 300`으로 쓰고 `constants.ts`의 `REVALIDATE_SECONDS`와 함께 바꾼다
- `next/image` 최적화는 `src/lib/image-hosts.ts`의 `OPTIMIZED_IMAGE_HOSTS`(next.config.ts remotePatterns와 공유)에 등록된 호스트만 가능하다. 새 이미지 호스트를 쓰려면 이 목록에 추가하고, 그 외 호스트는 `unoptimized`로 처리한다 (미등록 호스트를 최적화하면 렌더링 오류로 페이지가 깨진다)
- 노션 호출은 `limitNotion`(동시 3개)을 거치고, 본문 블록 캐시는 `projects` + `project:{id}` 태그를 모두 갖는다
- `error.tsx`의 "다시 시도"는 `reset()`만으로는 서버 컴포넌트 데이터를 다시 가져오지 않으므로 `router.refresh()`와 함께 호출한다 (`components/layout/error-state.tsx`)
- 에러·404 화면은 `components/layout/page-state.tsx`·`error-state.tsx`를 재사용한다. 자체 `<main>`을 만들지 않는다(레이아웃이 이미 `main`을 제공)
- 존재하지 않거나 비공개인 프로젝트는 `notFound()` 호출
- Pages Router, `getServerSideProps`, `getStaticProps` 사용 금지

```tsx
// ✅
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const project = await getProjectById(id)
  if (!project) notFound()
  return <ProjectView project={project} />
}

// ❌
export default function Page({ params }: { params: { id: string } }) {}
```

## 노션 연동 규칙 (핵심)

- Notion SDK는 v5. DB 쿼리는 `notion.dataSources.query({ data_source_id })` 사용. `databases.query` 사용 금지
- `data_source_id`는 `getDataSourceId()`(`src/lib/notion.ts`)로만 얻는다
- 노션 클라이언트는 `src/lib/notion.ts`의 `notion` 인스턴스만 사용한다. 다른 곳에서 `new Client()` 금지
- 노션 호출은 `src/lib/services/project.service.ts` 안에서만 수행한다. 페이지·컴포넌트에서 `notion`을 직접 import 금지
- 속성명은 `NOTION_PROPS`(`src/lib/constants.ts`)로만 참조한다. 속성명 문자열 하드코딩 금지
- `NOTION_PROPS`가 곧 공개 필드 화이트리스트다. 목록에 없는 속성은 `Project`로 변환하지 않는다
- **절대 노출 금지 필드**: `비고`, `소스 위치`, `문서 위치`, `09 문서`, `마지막 동기화` — `NOTION_PROPS`·`Project`·HTML·RSC 페이로드에 포함 금지
- 노출 조건은 `카테고리 ∋ AI` AND `공개 = true`. 쿼리 필터와 `isPublishedProject()` 이중 검증을 유지한다
- 노션 응답 → `Project` 변환은 `transformNotionToProject()`에서만 수행한다. 노션 원본 객체를 컴포넌트에 전달 금지
- 조회 함수는 `createCachedFetcher`(`unstable_cache`, 300초, 태그 `projects`)로 감싼다. 동시 요청은 `withDedup`으로 합친다
- 캐시 태그·주기는 `CACHE_TAGS`, `REVALIDATE_SECONDS`만 사용한다. 숫자 하드코딩 금지
- 노션 호출은 try-catch 후 `logger.error`로 기록하고, 사용자 메시지는 `ERROR_MESSAGES`를 사용한다. 토큰·내부 정보는 로그와 응답에 출력 금지

## 환경변수

- 변수는 `src/lib/env.ts`의 Zod `envSchema`를 거쳐서만 읽는다. `process.env` 직접 접근 금지
- 필수: `NOTION_API_KEY`(`secret_`/`ntn_` 접두사), `NOTION_DATABASE_ID`(32자). 선택: `NEXT_PUBLIC_BASE_URL`, `REVALIDATE_SECRET`(16자 이상), `VERCEL_URL`, `NOTION_API_BASE_URL`(**테스트 전용**: E2E 스텁 서버 주소. 로컬 호스트만 허용, `VERCEL_ENV=production`이면 거부, 배포 환경에는 등록 금지)
- 클라이언트 컴포넌트에서 `env` import 금지 (`NEXT_PUBLIC_` 외 노출 위험)
- 변수 추가 시 아래 3곳을 함께 수정한다

| 순서 | 파일                                                    |
| ---- | ------------------------------------------------------- |
| 1    | `src/lib/env.ts` — `envSchema` + `envSchema.parse` 인자 |
| 2    | `.env.local.example`                                    |
| 3    | `README.md` 환경변수 안내 (있는 경우)                   |

## 스타일링

- Tailwind 유틸리티 클래스 사용. 조건부 클래스는 `cn()`(`@/lib/utils`) 사용
- 색상은 시맨틱 토큰(`bg-background`, `text-foreground`, `text-muted-foreground`, `bg-primary` 등)만 사용
- 인라인 `style`, 템플릿 문자열 클래스 조합 금지
- 모바일 우선 작성 후 `sm:`/`md:`/`lg:`로 확장. 다크모드는 `next-themes` + 토큰으로 대응
- 새 UI 프리미티브는 `npx shadcn@latest add <name>`으로 추가한다. `components/ui/` 수동 편집 금지
- 이미지는 `next/image` 사용, `alt` 필수. 인터랙티브 요소는 키보드 접근 가능해야 한다 (WCAG 2.1 AA)

```tsx
// ✅
<div className={cn('rounded-lg bg-card p-4', isActive && 'border-primary')} />
// ❌
<div style={{ padding: 16 }} className="bg-white text-black" />
```

## 파일 연동 규칙 (동시 수정 필수)

| 변경 내용                | 함께 수정할 파일                                                                                                                                                                                                            |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 노션 속성 추가·변경      | `src/lib/constants.ts`(`NOTION_PROPS`) → `src/types/project.ts` → `src/lib/utils/notion-parser.ts` → (필터 대상이면) `project.service.ts`                                                                                   |
| `ProjectStatus` 값 변경  | `src/types/project.ts`, `src/lib/constants.ts`(`PROJECT_STATUSES`), 상태 배지 컴포넌트                                                                                                                                      |
| 새 라우트 추가           | `page.tsx` + `loading.tsx` + `error.tsx`, 상세 계열은 `not-found.tsx`(단, 동적 id 상세 라우트는 `loading.tsx`를 두지 않음 — Next.js 15 규칙 참고), 공개 라우트는 `sitemap.ts`, 네비 대상이면 `components/layout/header.tsx` |
| 캐시 주기·태그 변경      | `src/lib/constants.ts`, `src/app/api/revalidate/route.ts`                                                                                                                                                                   |
| 환경변수 추가            | 「환경변수」 표의 3곳                                                                                                                                                                                                       |
| Task 완료                | `docs/ROADMAP.md`(✅ 표시·Phase 요약표 진행 수치. v1 Task 023은 `docs/roadmap/ROADMAP_v1.md`), `tasks/XXX-*.md` 체크박스·테스트 결과                                                                                        |
| 요구사항 변경            | `docs/PRD.md` → `docs/ROADMAP.md` → `CLAUDE.md`(필요 시) → 이 문서                                                                                                                                                          |
| 기술 스택·명령어 변경    | `CLAUDE.md`, `README.md`, 이 문서                                                                                                                                                                                           |
| 노션 응답·속성 구조 변경 | `tests/fixtures/notion/`(픽스처), `tests/unit/`(변환·화이트리스트 테스트), 스텁 서버(`tests/e2e/notion-stub/`)                                                                                                              |
| CI 작업 이름 변경        | `.github/workflows/ci.yml`, `README.md`(CI 표), 저장소 브랜치 보호의 필수 체크 이름(소유자 작업). 작업 이름은 `check-all`·`test`·`build`·`e2e`                                                                              |

## 워크플로우 (ROADMAP 기준)

1. 작업 전 `docs/ROADMAP.md`에서 현재 Task와 선행 Task를 확인한다 (v1 Task 023은 `docs/roadmap/ROADMAP_v1.md`)
2. `tasks/XXX-description.md` 작업 파일을 명세로 따른다. 파일이 없으면 `docs/ROADMAP.md`의 해당 Task 항목으로 `tasks/000-sample.md` 형식에 맞춰 생성한다. 모든 구현 Task에 `## 테스트 체크리스트` 섹션을 포함하고, **자동화 테스트**와 **탐색 검증(Playwright MCP)** 으로 나눠 적는다
3. 더미 데이터(`src/lib/mock`, `public/mock`)는 Task 015에서 제거했다. 페이지는 `project.service`만 사용한다
4. **완료 조건(DoD)은 `docs/ROADMAP.md`의 「공통 완료 조건」을 따른다.** 요약: ① 구현과 **같은 변경에 자동화 테스트를 작성**하고(순수 함수·API 로직은 `tests/unit`의 Vitest, 사용자 플로우·보안 회귀는 `tests/e2e`의 Playwright 러너) 정상·오류·경계·보안 케이스를 포함한다 ② 자동화가 어려운 항목(시각 품질, 실제 노션·프로덕션 연동, 외부 검증 도구)만 **Playwright MCP 탐색 검증**으로 보완하고 어떤 항목을 왜 탐색 검증으로 했는지 작업 파일에 적는다 ③ 시나리오·결과(재테스트 포함)를 작업 파일에 기록한다. Playwright MCP는 더 이상 기본 검증 수단이 아니라 **보조 수단**이다
5. `npm run check-all` → `npm run test` → `npm run build` 통과 확인. 사용자 플로우·보안·라우팅·캐시에 영향이 있으면 `npm run test:e2e`도 통과시킨다. PR을 올렸다면 **CI(`check-all`·`test`·`build`·`e2e`)가 녹색**이어야 한다
6. 테스트 통과 후에만 ROADMAP에 ✅ 표시한다
7. **Task 하나를 끝내면 중단하고 사용자의 다음 지시를 기다린다**. 다음 Task를 자동으로 시작하지 않는다
8. 오픈 이슈(`ROADMAP.md`의 「결정 필요 항목」)가 걸린 Task는 시작 전에 사용자에게 결정을 요청한다

## 테스트 규칙

- 테스트는 PR마다 CI가 자동 실행한다. 단위 테스트의 커버리지 임계값(`src/lib/filters.ts`·`src/lib/utils/**`, 라인 90%·분기 80%)을 낮추지 않는다
- 테스트·픽스처·CI에 **실제 노션 토큰·DB ID·로컬 경로를 넣지 않는다.** 형식만 맞는 가짜 값만 쓰고, E2E는 로컬 스텁 서버(`tests/e2e/notion-stub`)와 `NOTION_API_BASE_URL`로 노션 의존을 끊는다
- E2E는 시나리오(`normal`·`private-props`·`empty`·`notion-500`)마다 스텁·빌드·앱을 따로 띄우는 `npm run test:e2e`(`tests/e2e/run-scenarios.ts`)로 실행한다. 직접 `playwright test`를 쓰면 스텁을 먼저 띄워야 한다. 실행 전에 `npm run dev`(개발 서버)를 끄고, 끝난 뒤 `.next`가 지워지는 것이 정상이다(스텁 데이터가 일반 빌드에 섞이지 않게 하기 위함)
- 테스트가 통과하는 것만으로 충분하지 않다: 새 회귀 테스트는 **결함을 일부러 되살렸을 때 실패하는지** 한 번 확인한다
- 버그를 고칠 때는 그 버그를 재현하는 테스트를 먼저(또는 같이) 추가한다
- Husky `pre-commit`은 속도를 위해 `lint-staged`(ESLint·Prettier)만 실행한다. 단위 테스트는 CI가 강제하므로 커밋 전에 로컬에서 `npm run test`를 직접 실행한다

## Git 규칙

- 브랜치명: `feature/기능명`
- 커밋 메시지: 한국어, 이모지+컨벤셔널 형식 (예: `✨ feat: 프로젝트 카드 컴포넌트 추가`)
- **커밋 전 반드시 린트 실행** (`npm run lint`). Husky `pre-commit`이 `lint-staged`를 실행하며 `--no-verify` 사용 금지
- 시크릿 파일(`.env.local`) 커밋 금지. `.env.local.example`만 커밋한다
- 사용자가 요청할 때만 커밋·푸시한다

## AI 결정 기준

| 상황                       | 결정                                                                                                           |
| -------------------------- | -------------------------------------------------------------------------------------------------------------- |
| 상호작용 필요 여부 불명확  | Server Component로 작성, 필요한 하위 조각만 Client로 분리                                                      |
| 새 UI 필요                 | shadcn/ui 존재 여부 확인 → 있으면 사용, 없으면 Tailwind로 조립                                                 |
| 노션 필드 노출 여부 불명확 | 노출하지 않는다. `NOTION_PROPS` 추가 전 PRD 확인                                                               |
| 필터 상태 저장             | URL 쿼리 파라미터 사용 (클라이언트 전역 상태 금지)                                                             |
| 라이브러리 API 불확실      | `context7` MCP로 현재 문서 확인 후 작성                                                                        |
| 폼 필요                    | MVP 제외 기능. 필요 시 `docs/guides/forms-react-hook-form.md` 패턴 (RHF + Zod + Server Action, 서버 검증 필수) |
| 기존 견적서 잔재 발견      | 재사용 금지. 삭제 대상이면 사용자에게 보고                                                                     |

## 금지 사항

- 노션 비공개 필드(`비고`·`소스 위치`·`문서 위치`·`09 문서`·`마지막 동기화`) 노출
- `process.env` 직접 접근, 클라이언트에서 `env` 사용
- 페이지·컴포넌트에서 `notion` 직접 호출, 속성명 문자열 하드코딩
- `components/ui/` 수동 수정
- 인라인 스타일, 하드코딩 색상, 상대 경로 import
- Pages Router, `params` 동기 접근
- `app/admin`, `app/invoice`, `components/pdf`, `@react-pdf/renderer`, `jose` 등 견적서 코드·의존성 재도입
- 자동화 테스트(`test`·필요 시 `test:e2e`)·`check-all`·`build`·CI 통과 전 Task 완료 처리
- 실제 노션 토큰·DB ID·로컬 경로를 테스트 픽스처·CI 설정에 넣기, `NOTION_API_BASE_URL`을 배포 환경에 등록
- 테스트를 통과시키려고 단언을 약화하거나 `test.skip`·`.only`로 가리기 (알려진 결함은 사유와 함께 `test.fixme`로 표시하고 작업 파일에 남긴다)- 요청 범위를 넘는 Task 자동 진행
