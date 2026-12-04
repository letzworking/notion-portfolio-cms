# Task 027: Playwright E2E 러너 및 노션 모킹 전략 구축

> 기준: `docs/ROADMAP.md` Phase 6 / 예상 1.5~2일 / 관련 기능: F001 / 상태: ✅ 완료
> 선행: Task 024(픽스처·Vitest 환경). 결정: 오픈 이슈 7(E2E 노션 모킹 방식). 완료 판정: 전환 기간 예외(`check-all`·`build` + 자동화 테스트), 로컬 `npm run test:e2e` 1회 완주.

## 개요

노션 호출은 서버(Server Component·ISR·sitemap)에서 일어나 브라우저의 `page.route`로 가로챌 수 없다. 그래서 **앱이 노션 대신 로컬 스텁 서버를 호출하게** 만들고, 스텁이 Task 024 픽스처로 응답하게 했다. 시나리오(정상·노션 500·공개 0건 등)는 스텁이 어떤 응답을 주느냐로 바꾼다.

## 결정 (오픈 이슈 7, 2026-12-04, 사용자 선택)

**로컬 스텁 서버 + SDK `baseUrl` 주입**을 쓴다. 대안이던 Node용 MSW(`instrumentation.ts`)는 앱 코드에 테스트용 계측을 넣어야 하고, 실제 노션 테스트 DB는 시크릿 관리와 외부 상태 의존(불안정) 때문에 택하지 않았다.

기본안에 더한 안전장치: 로드맵은 "프로덕션이면 거부"만 요구했지만, 토큰이 외부로 나가는 길을 아예 막기 위해 **로컬 호스트 주소(`localhost`·`127.0.0.1`·`[::1]`)만 허용**한다. 노션 토큰은 요청 헤더에 실리므로, 이 변수에 외부 주소가 들어가면 토큰이 그 주소로 전송된다.

## 관련 파일

**앱 코드 (`src/`)**

- [x] `src/lib/env.ts` (`NOTION_API_BASE_URL`·`VERCEL_ENV` 추가: 로컬 호스트만 허용, 끝 슬래시 제거, 빈 문자열은 미설정, `VERCEL_ENV=production`이면 스키마 단계에서 거부)
- [x] `src/lib/notion.ts` (변수가 있을 때만 SDK `baseUrl`로 사용, 스텁 사용 시 경고 로그 1회)
- [x] `src/app/projects/(list)/page.tsx` (**빌드 복원력 수정**, 아래 "발견 사항 1")
- [x] `.env.local.example`, `README.md` (환경변수 3곳 동시 수정 규칙: 테스트 전용·등록 금지 명시)

**스텁 서버 (`tests/e2e/notion-stub/`)**

- [x] `scenarios.ts` (시나리오 정의, 시나리오별 반환 페이지, 기본 포트·지연)
- [x] `notion-filter.ts` (앱이 쓰는 `and`/`or`/`multi_select.contains`/`checkbox.equals` 필터와 `last_edited_time` 정렬만 지원, 그 밖은 400)
- [x] `server.ts` (`createStubServer`: `databases.retrieve`·`dataSources.query`·`pages.retrieve`·`blocks.children.list`, 헬스 체크 `/__health`, 요청 기록 `/__requests`)
- [x] `start.ts` (CLI 진입점, `STUB_SCENARIO`·`STUB_PORT`·`STUB_DELAY_MS`)

**Playwright (`tests/e2e/`, `playwright.config.ts`)**

- [x] `playwright.config.ts` (`webServer`: 스텁 → 캐시 정리 + 빌드 + 시작, 프로젝트: 모바일 375px·데스크톱 1280px, 실패 시 trace·스크린샷)
- [x] `run-scenarios.ts` (시나리오 순차 실행기 + 종료 후 `.next` 정리), `global-setup.ts`
- [x] `support/e2e-config.ts` (설정 해석·가짜 환경값), `preflight.ts` (스텁 미기동 안내), `clean-fetch-cache.mjs`(시작 전 캐시 정리), `clean-next-output.ts`(종료 후 `.next` 정리)
- [x] `specs/normal/smoke.spec.ts`, `specs/notion-500/error-ui.spec.ts`, `specs/empty/empty-state.spec.ts`

**단위 테스트 (`tests/unit/`)**

- [x] `env.test.ts`(확장), `notion-client.test.ts`, `notion-stub.test.ts`, `e2e-support.test.ts`

**설정**: `package.json`(`@playwright/test`·`tsx` 개발 의존성, `test:e2e`·`test:e2e:install` 스크립트)

## 수락 기준

- [x] 정상·오류·경계·보안 케이스가 각 1개 이상 (단위 + E2E)
- [x] 스텁 데이터로 빌드·기동한 앱에서 홈·목록·상세가 픽스처 값으로 렌더링
- [x] 스텁이 500을 주는 시나리오에서 에러 UI, 스텁 미기동 시 명확한 메시지로 실패
- [x] `VERCEL_ENV=production` + 스텁 변수 조합에서 env 파싱 실패, 스텁 응답·요청 기록·로그에 토큰 없음
- [x] 변수 없이 기동하면 실제 노션 주소 사용 (단위 테스트 + 실제 `npm run build`가 실제 노션 데이터로 완료됨을 확인)
- [x] 로컬에서 `npm run test:e2e` 1회 완주 (3개 시나리오, 순서를 뒤집어도 통과)
- [x] `npm run check-all`, `npm run build`, `npm run test:coverage` 통과

## 설계 결정: 시나리오 격리

시나리오마다 **빌드부터 새로, 서버도 새로** 띄운다 (시나리오 하나당 Playwright 한 번 실행, 실행기가 순서대로 호출).

이유는 노션 데이터가 여러 곳에 남기 때문이다: ① 빌드 시점 정적 HTML(ISR·`generateStaticParams`), ② 디스크 데이터 캐시(`.next/cache/fetch-cache`, `unstable_cache`), ③ 서버 프로세스의 모듈 전역(`lastGoodProjects`·`cachedDataSourceId`·`lastGoodBlocks`). 요청 헤더로 시나리오를 바꾸는 방식은 이 셋 때문에 이전 시나리오의 데이터가 섞인다.

- 서버 시작 순서: 스텁 → (캐시 정리 + 빌드) → 앱. 빌드 중에도 노션을 조회하므로 스텁이 먼저 떠 있어야 한다.
- 측정(Windows, 빌드 포함): normal 22~25초, empty 20~21초, notion-500 약 20초. 전체 약 65초.
- `distDir`을 따로 쓰는 방식은 채택하지 않았다 (Next가 `tsconfig.json`의 `include`를 자동 수정함).

## 테스트 결과

실행일 2026-12-04, Vitest 5.1.2, Playwright 1.65.2.

- `npm run test`: **18개 파일 348개 통과** (Task 026까지 283개 → 이번에 추가 65개). 커버리지 임계값(라인 90%·분기 80%) 통과.
- `npm run test:e2e`: **3개 시나리오 22개 테스트 통과** (normal 10 + empty 6 + notion-500 6, 각 스펙이 375px·1280px 두 프로젝트에서 실행). 순서를 뒤집은 실행(notion-500 → empty → normal)도 모두 통과해 시나리오 간 데이터가 섞이지 않음을 확인.
- 스텁 서버 없이 `E2E_EXTERNAL_SERVERS=1 playwright test`를 실행하면 `노션 스텁 서버(http://127.0.0.1:4010)에 연결할 수 없습니다` 와 해결 방법(`npm run test:e2e`, 직접 스텁 기동 명령, 포트 확인)이 나오고 종료 코드 1로 실패.
- `npm run check-all`·`npm run build` 통과. E2E 직후 `.next`가 지워지고, 이어서 실행한 일반 `npm run build`가 **실제 노션 데이터**(스텁 픽스처 ID 0건)로 완료됨을 확인.

### 테스트가 실제로 잡는지 시험 (소스 변조 후 즉시 원복, 9종 모두 검출)

원복은 변조 전후 파일 해시가 같은 것으로 확인했다.

| 변조                                                          | 결과     |
| ------------------------------------------------------------- | -------- |
| env: 프로덕션 거부 규칙 제거 (보안)                           | 3개 실패 |
| env: 로컬 호스트 검사 제거 (보안)                             | 3개 실패 |
| notion: `baseUrl` 주입 제거                                   | 7개 실패 |
| notion: 스텁 경고 로그에 토큰 포함, 마스킹되지 않는 키 (보안) | 1개 실패 |
| 스텁: 요청 기록에 인증 헤더 포함 (보안)                       | 2개 실패 |
| 스텁: 인증 헤더 검사 제거                                     | 1개 실패 |
| 정리: `.next` 대신 루트 전체 삭제                             | 2개 실패 |
| 정리: `.next`가 없을 때 `true` 반환                           | 2개 실패 |

- 첫 시험에서 "경고 로그에 `token` 키로 토큰 포함" 변조가 살아남았다. 테스트의 빈틈이 아니라 `src/lib/logger.ts`가 `token`·`secret` 같은 키 이름을 `[REDACTED]`로 바꾸기 때문이었다(로거가 두 번째 방어선). 마스킹되지 않는 키 이름으로 바꿔 다시 시험해 검출됨을 확인했다.

## 발견 사항

**1. `/projects`가 노션을 먼저 호출해 노션 장애 중에는 빌드가 실패했다 (수정)** (`src/app/projects/(list)/page.tsx`)

- 증상: 스텁이 모든 호출에 500을 주는 시나리오에서 `next build`가 실패했다.
- 원인: 페이지가 `getProjects()`를 `await searchParams`보다 먼저 호출했다. 빌드 중 정적 생성을 시도하다 노션 오류를 만나 빌드가 중단됐다. 상세의 `generateStaticParams`·사이트맵·홈 대표 섹션은 이미 오류를 스스로 처리해 장애가 빌드를 막지 않는데, 목록만 달랐다.
- 처리: `await searchParams`를 `getProjects()` 앞으로 옮겼다. 이 페이지는 원래 요청마다 렌더링되는 동적 페이지(`ƒ /projects`)이고 렌더링 결과·동작은 그대로다. 순서가 바뀌면 안 되는 이유를 주석으로 남겼다.
- 영향: 로드맵이 요구한 범위 밖의 `src/` 변경이다. 이 수정이 없으면 노션 500 시나리오를 E2E로 만들 수 없고, 실제 배포에서도 노션 장애 중 배포가 막힐 수 있었다.

**2. E2E가 `.next`에 스텁 데이터를 남겨 이후 빌드가 실제 노션 대신 스텁 데이터로 만들어졌다 (수정)**

- 증상: E2E 직후 `npm run build`를 실행하니 `/projects/aaaaaaaa-0000-…`(픽스처 ID)로 상세 페이지가 만들어졌다. `.env.local`에는 스텁 설정이 없고 스텁 서버도 꺼져 있었다.
- 원인: 시나리오 **시작 전**에는 데이터 캐시를 비웠지만 **종료 후** 정리가 없었다. 일반 빌드가 `.next/cache/fetch-cache`의 스텁 데이터를 재사용했다 (캐시 키는 환경이 아니라 함수·인자로 정해진다).
- 위험: 로컬 `npm run start`가 픽스처 페이지를 서빙하고, 로컬 빌드 산출물을 배포하는 방식(`vercel deploy --prebuilt` 등)을 쓰면 배포에도 섞일 수 있다. Git 연동 배포는 Vercel이 새로 빌드하므로 영향이 없다.
- 처리: 실행기(`run-scenarios.ts`)가 모든 시나리오가 끝나면(실패해도) `.next`를 지운다. 정리 함수는 단위 테스트(5개)와 변조 시험으로 검증했고, 실제로 E2E 직후 `.next`가 없어지고 이어진 빌드가 실제 노션 데이터로 완료됨을 확인했다.
- 앞선 "`npm run build` 통과" 확인 한 번은 이 캐시 때문에 실제 노션 경로를 검증하지 못한 것이었다. 정리 후 다시 실행해 통과를 확인했다.

## 알려진 한계

- **정리가 건너뛰어지는 경우**: Ctrl+C로 중단하면 실행기가 정리 없이 종료되고, `npx playwright test`를 직접 실행하면 정리 자체가 없어 `.next`에 스텁 데이터가 남을 수 있다 (중단 시 동작은 자동 검증하지 않았다). 그때는 `.next`를 직접 지운다. 다음 E2E는 시작 시 캐시를 정리하므로 E2E끼리는 섞이지 않는다.
- **개발 서버**: E2E 빌드가 `.next`를 덮어쓰고 끝나면 지우므로, E2E 전에 `npm run dev`를 종료한다.
- **완전한 오프라인은 아님**: 정상 시나리오에서 Next 이미지 최적화가 픽스처의 가짜 `file` 이미지 주소(`prod-files-secure.s3.us-west-2.amazonaws.com`)를 **실제 호스트**로 요청해 403을 받는다. 화면은 대체 UI로 처리되어 테스트에 영향이 없고 서버 로그에 경고만 남는다. 노션 API 호출은 모두 스텁으로 간다. 완전 격리가 필요하면 Task 034(이미지 영구 저장) 이후 이미지 호스트를 스텁으로 돌린다.
- **E2E 스펙이 없는 시나리오**: `rate-limit-429`·`slow`·`missing-field`는 스텁이 지원하고 계약 테스트(`notion-stub.test.ts`)로 응답을 검증했지만 E2E 스펙은 없다. Task 028에서 필요한 만큼 추가한다.
- 스텁은 앱이 쓰는 필터·정렬 조합만 지원한다. 앱이 새 필터를 쓰면 스텁이 400을 돌려주므로 테스트가 바로 실패해 알려 준다.

## 변경 사항 요약

- **추가**: `playwright.config.ts`, `tests/e2e/**`(스텁·지원 코드·실행기·스펙 3종), `tests/unit/notion-client.test.ts`·`notion-stub.test.ts`·`e2e-support.test.ts`, 이 작업 파일
- **수정**: `src/lib/env.ts`, `src/lib/notion.ts`, `src/app/projects/(list)/page.tsx`, `tests/unit/env.test.ts`, `package.json`·`package-lock.json`, `.env.local.example`, `README.md`, `docs/ROADMAP.md`
