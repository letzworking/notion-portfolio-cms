# 노션 기반 AI 프로젝트 포트폴리오 CMS

노션 포트폴리오 전용 데이터베이스('포트폴리오 프로젝트')를 CMS로 활용하여, 노션에서 편집한 AI 프로젝트가 웹 포트폴리오(목록·필터·상세)에 자동 반영되는 시스템입니다.

## 🎯 프로젝트 개요

**목적**: 노션에서 프로젝트를 편집하면 별도 관리자 화면 없이 웹 포트폴리오에 자동 반영
**범위**: 카테고리 `AI` + `공개` 체크된 프로젝트만 노출 (목록 · 필터/검색 · 상세 · 홈)
**사용자**: 방문자(채용 담당자, 클라이언트, 동료 개발자), 소유자(노션으로 콘텐츠 관리)

## 📱 주요 페이지

1. **홈** (`/`) - 소개와 대표 프로젝트, 목록 진입 CTA
2. **프로젝트 목록** (`/projects`) - 카드 그리드, 상태/언어/키워드 필터
3. **프로젝트 상세** (`/projects/[id]`) - 요약, 기술 스택, 링크, 노션 본문 렌더링
4. **404 / 에러** - 존재하지 않거나 비공개인 프로젝트 접근 시 안내

## ⚡ 핵심 기능

- 노션 데이터베이스 연동: Notion API로 공개 대상 프로젝트만 조회
- 프로젝트 목록 및 필터/검색: URL 쿼리 파라미터 기반
- 프로젝트 상세: DB 속성과 노션 페이지 본문 블록 렌더링
- 캐싱 및 재검증: `unstable_cache` + ISR(기본 300초), 태그 기반 온디맨드 재검증
- 공개 필드 화이트리스트: 허용된 필드만 변환하여 비공개 정보 노출 차단
- 반응형 · 다크모드 · SEO/OG 메타 · 접근성(WCAG 2.1 AA)

## 🛠️ 기술 스택

- Framework: Next.js 15.5.3 (App Router + Turbopack)
- Runtime: React 19.1.0, TypeScript 5
- Styling: TailwindCSS v4, shadcn/ui (new-york), Radix UI, Lucide Icons
- 다크모드: next-themes
- 외부 API: @notionhq/client (data source 기반)
- 검증: Zod
- 개발 도구: ESLint 9, Prettier 3, Husky, lint-staged
- 테스트: Vitest (단위), Playwright (E2E, 노션은 로컬 스텁 서버), GitHub Actions (CI)
- 배포: Vercel

## 🚀 시작하기

```bash
# 의존성 설치
npm install

# 환경 변수 설정
cp .env.local.example .env.local
# NOTION_API_KEY, NOTION_DATABASE_ID, NEXT_PUBLIC_BASE_URL, REVALIDATE_SECRET 입력

# 개발 서버 실행
npm run dev

# 모든 검사 (타입체크 + 린트 + 포맷)
npm run check-all

# 단위 테스트 (노션 토큰 없이 실행됩니다)
npm run test

# 프로덕션 빌드
npm run build
```

E2E 테스트 실행법은 아래 [🧪 테스트](#-테스트)를 참고하세요.

### 환경 변수

| 변수                   | 용도                               | Vercel 적용 범위             | 빌드 타임 필요   |
| ---------------------- | ---------------------------------- | ---------------------------- | ---------------- |
| `NOTION_API_KEY`       | 노션 Integration 토큰 (서버 전용)  | Production, Preview          | **필요**         |
| `NOTION_DATABASE_ID`   | '포트폴리오 프로젝트' DB ID        | Production, Preview          | **필요**         |
| `NEXT_PUBLIC_BASE_URL` | 사이트 URL (OG·sitemap 생성)       | **Production만**             | 필요 (빌드 반영) |
| `REVALIDATE_SECRET`    | 온디맨드 재검증 API 보호 토큰      | Production만 (프리뷰 미설정) | 불필요 (런타임)  |
| `NOTION_API_BASE_URL`  | [테스트 전용] E2E용 노션 스텁 주소 | **등록 금지**                | 해당 없음        |

- 빌드 중에도 노션을 조회하므로(상세 페이지 사전 생성·sitemap) `NOTION_*`가 없으면 **빌드가 실패**합니다 (`env.ts` 검증 오류).
- 값을 **빈 문자열로 등록하지 마세요.** 특히 `NEXT_PUBLIC_BASE_URL`의 빈 값은 `Invalid URL`로 빌드가 실패합니다 (미설정이면 기본값을 씁니다). `REVALIDATE_SECRET`의 빈 값은 '미설정'으로 취급됩니다.
- `NEXT_PUBLIC_BASE_URL`은 Production에만 등록합니다. 프리뷰에서는 미설정이어야 `VERCEL_URL`(프리뷰 자신의 주소)로 대체되어 canonical·OG가 프로덕션을 가리키지 않습니다. 값을 바꾸면 **재배포(재빌드)** 해야 반영됩니다.
- `VERCEL_URL`·`VERCEL_ENV`는 Vercel이 넣는 시스템 변수입니다 (직접 등록하지 않고, 프로젝트 설정의 시스템 환경변수 노출을 끄지 않습니다).
- 운영 시크릿은 Vercel 환경변수에만 두고, 문서·로그·커밋에 남기지 않습니다 (Sensitive 변수로 등록 권장).
- `NOTION_API_BASE_URL`은 E2E 테스트가 노션 대신 로컬 스텁 서버(`tests/e2e/notion-stub`)를 호출하게 하는 **테스트 전용** 변수입니다. Vercel에는 등록하지 않습니다. `VERCEL_ENV=production`에서 설정되면 시작(빌드)이 실패하고, 로컬 호스트(`localhost`·`127.0.0.1`·`[::1]`) 주소만 허용합니다. 비어 있으면 실제 노션을 호출합니다.

### 온디맨드 재검증 (`POST /api/revalidate`)

노션에서 수정한 내용을 기본 재검증 주기(300초)를 기다리지 않고 바로 반영합니다.

1. 시크릿 생성: `openssl rand -hex 32` 결과를 `.env.local`(배포 환경에서는 환경 변수)의 `REVALIDATE_SECRET`에 넣습니다 (16자 이상, `change-me`로 시작하는 자리표시 값은 인정되지 않습니다).
2. 호출: 시크릿은 **헤더로만** 보냅니다 (쿼리 문자열은 로그·히스토리에 남으므로 지원하지 않습니다).

```bash
# 프로젝트 목록·홈·상세 본문 전체 재검증
curl -X POST https://example.com/api/revalidate \
  -H "x-revalidate-secret: $REVALIDATE_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"tag":"projects"}'

# 특정 프로젝트 본문만 재검증 (Authorization Bearer 방식도 가능)
curl -X POST https://example.com/api/revalidate \
  -H "Authorization: Bearer $REVALIDATE_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"tag":"project:{노션 page id}","path":"/projects/{노션 page id}"}'
```

- `tag: projects`는 목록·홈·상세 본문에 더해 모든 상세 페이지도 함께 재검증합니다(공개 해제로 캐시된 404가 다시 공개해도 남는 것을 막기 위함).
- 허용 대상: `tag`는 `projects` 또는 `project:{id}`, `path`는 `/`·`/projects`·`/projects/{id}`만 가능합니다. `tag`·`path` 중 하나 이상 필요합니다.
- 응답: 200(성공), 400(형식 오류·허용되지 않은 대상·본문 1KB 초과), 401(시크릿 누락·불일치·서버 미설정), 405(POST 외), 429(요청 과다, `Retry-After`), 500(실행 오류). 모든 응답은 `Cache-Control: no-store`입니다.
- rate limit: 클라이언트당 분당 10회(전역 60회). 인메모리 방식이라 서버리스 환경에서는 인스턴스마다 따로 세므로 엄격한 전역 제한이 아닙니다 (MVP 허용 범위).
- 노션 버튼 자동화 연동: 노션 자동화의 "웹훅 보내기"는 커스텀 헤더(`x-revalidate-secret`)를 지원하지만, **본문을 사용자가 정할 수 없고 형식이 문서화되어 있지 않습니다.** 이 API는 본문이 `{"tag":"projects"}`(1KB 이하, `tag`·`path` 외 필드 불가)여야 하므로 노션이 보내는 본문 그대로는 400이 될 수 있습니다. 이 저장소는 웹훅 연동을 구현하지 않으며, 연동하려면 실제 요청 본문을 확인한 뒤 방식을 정해야 합니다(쿼리스트링 대상 지정 지원, 중계기 사용 등 — `tasks/023-vercel-deploy.md` 참고). 연동하지 않아도 300초 자동 반영과 아래 수동 호출로 충분합니다.

## 🧪 테스트

테스트는 **실제 노션 토큰 없이** 돕니다. 단위 테스트는 형식만 맞는 가짜 환경값을 스스로 주입하고(`tests/setup.ts`), E2E는 노션 대신 로컬 스텁 서버를 호출합니다. 개발자 PC의 `.env.local`(실제 토큰)은 테스트 결과에 영향을 주지 않습니다. Node 22 이상을 쓰세요(`.nvmrc`: 22).

| 구분           | 위치                     | 도구       | 확인하는 것                                                                                                    |
| -------------- | ------------------------ | ---------- | -------------------------------------------------------------------------------------------------------------- |
| 단위 테스트    | `tests/unit/`            | Vitest     | 노션 응답 변환·공개 필드 화이트리스트·필터·이전/다음·대표 선정·블록 변환·env 검증 등                           |
| E2E            | `tests/e2e/specs/`       | Playwright | 방문자 여정, 필터, 404·에러 UI, 재검증 API 규약, 비공개 정보 노출 0건(HTML·RSC·번들·사이트맵), 다크모드·접근성 |
| 노션 스텁 서버 | `tests/e2e/notion-stub/` | Node.js    | 시나리오별로 노션 API 응답을 흉내 냄                                                                           |
| 픽스처         | `tests/fixtures/notion/` | JSON       | 단위·E2E가 함께 쓰는 노션 응답 (가짜 값만)                                                                     |

### 단위 테스트

```bash
npm install                 # 처음 한 번 (CI와 똑같이 하려면 npm ci)
npm run test                # 전체 실행
npm run test:watch          # 파일을 고칠 때마다 다시 실행
npm run test:coverage       # 커버리지 측정 + 임계값 검사 (미달하면 실패), 리포트는 coverage/
npx vitest run tests/unit/filters.test.ts   # 파일 하나만
```

커버리지 임계값은 `src/lib/filters.ts`와 `src/lib/utils/**`에 라인 90%·분기 80%입니다 (`vitest.config.mts`).

### E2E 테스트

```bash
# 개발 서버(npm run dev)가 켜져 있다면 먼저 끄세요. 같은 .next 폴더를 쓰기 때문입니다.
npm run test:e2e:install    # 처음 한 번: Playwright용 Chromium 설치
                            # (리눅스에서 시스템 라이브러리가 없다면 npx playwright install --with-deps chromium)
npm run test:e2e            # 전체 시나리오를 차례로 실행 (PC에 따라 약 2~5분)
```

`npm run test:e2e`는 시나리오(`normal`·`private-props`·`empty`·`notion-500`)마다 **스텁 서버 기동 → 빌드 → 앱 기동(포트 4000) → 375px·1280px 브라우저 + HTTP 스펙 실행**을 따로 반복합니다. 시나리오마다 스텁 응답이 달라서 빌드 시점의 캐시가 섞이면 안 되기 때문입니다. 하나가 실패해도 나머지를 계속 실행하고, 마지막에 요약을 출력하며, 하나라도 실패하면 종료 코드 1로 끝납니다.

```bash
npm run test:e2e -- notion-500                    # 시나리오 하나만
npm run test:e2e -- normal --project=mobile-375   # 뷰포트 하나만 (mobile-375 / desktop-1280 / api)
npm run test:e2e -- normal --grep=404             # 이름으로 거르기 (공백이 든 값은 셸이 쪼개므로 공백 없는 값을 쓰세요)
npm run test:e2e -- empty --headed                # 브라우저를 눈으로 보며 실행
npx playwright show-report playwright-report/normal   # 시나리오별 HTML 리포트 (실패 시 trace·스크린샷 포함)
npm run test:build          # 스텁으로 일반 빌드 + 공개 프로젝트 상세가 정적 생성됐는지 확인 (CI의 build 작업)
```

- 실행이 끝나면 **`.next`가 삭제**됩니다. 스텁 데이터로 만든 산출물이 이후 `npm run build`·`start`에 섞이지 않게 하려는 것이며 정상입니다. 도중에 Ctrl+C로 끊었다면 `.next`를 직접 지우세요.
- `test-results/`·`playwright-report/`·`coverage/`는 Git에 올라가지 않습니다.
- 시나리오: `normal`(공개 3건 + 비공개·AI 아님 페이지), `private-props`(공개 프로젝트에 비공개 속성을 주입해 화이트리스트가 막는지 확인), `empty`(공개 0건), `notion-500`(모든 노션 호출이 500). 스펙이 없는 `missing-field`·`rate-limit-429`·`slow`는 스텁에만 있어 직접 띄워 눈으로 확인할 때 쓰세요.
- E2E 중 Next 이미지 최적화가 픽스처의 가짜 이미지 주소로 실제 호스트에 요청해 403이 나는 로그가 보일 수 있습니다. 테스트 결과와 무관합니다.

### 스텁 서버를 직접 띄워 보기

화면을 눈으로 확인하거나 특정 시나리오를 디버깅할 때 스텁을 따로 띄울 수 있습니다.

```bash
# 터미널 1: 스텁 서버 (STUB_SCENARIO: normal / private-props / empty / notion-500 / missing-field / rate-limit-429 / slow, 기본 normal)
STUB_SCENARIO=normal STUB_PORT=4010 npx tsx tests/e2e/notion-stub/start.ts
# PowerShell: $env:STUB_SCENARIO='normal'; npx tsx tests/e2e/notion-stub/start.ts

# 터미널 2: 앱을 스텁에 연결해 실행 (값은 모두 가짜)
NOTION_API_KEY=secret_e2e_stub_dummy_token_not_real \
NOTION_DATABASE_ID=eeeeeeeeeeeeeeeeeeeeeeeeeeee0001 \
NOTION_API_BASE_URL=http://127.0.0.1:4010 \
npm run dev
```

이미 떠 있는 스텁(포트 4010)·앱(포트 4000)에 대해 스펙만 돌리려면 `E2E_EXTERNAL_SERVERS=1 E2E_SCENARIO=normal npx playwright test`를 씁니다. 앱은 `tests/e2e/support/e2e-config.ts`의 가짜 환경값으로 빌드·기동해야 합니다. 스텁이 없으면 원인과 해결 방법을 알려 주는 메시지로 먼저 실패하고, 포트는 `E2E_APP_PORT`·`E2E_STUB_PORT`로 바꿀 수 있습니다.

### 테스트를 쓸 때

- 새 로직에는 **같은 변경에 테스트를 함께** 추가합니다. 순수 함수·API 로직은 `tests/unit`, 사용자 플로우·보안 회귀는 `tests/e2e`입니다.
- 노션 응답이 필요하면 `tests/fixtures/notion/`의 픽스처를 쓰거나 추가하세요. **실제 토큰·DB ID·로컬 경로는 넣지 않습니다.**
- 새 회귀 테스트는 결함을 일부러 되살렸을 때 실패하는지 한 번 확인하세요.
- 자동화하기 어려운 항목(시각 품질, 실제 노션·프로덕션 연동)만 Playwright MCP로 직접 확인하고 작업 파일(`tasks/`)에 사유와 함께 기록합니다. Task 015·019의 v1 시나리오가 어떤 자동화 테스트로 대체됐는지는 `tasks/030-phase6-regression.md`의 대조표를 보세요.

## 🔍 CI (GitHub Actions)

PR과 `main` 푸시마다 `.github/workflows/ci.yml`이 코드를 검증합니다. **CI는 검증만 하고 배포하지 않습니다.** 배포는 Vercel Git 연동이 맡습니다 (CI = 검증, Vercel = 배포).

| 작업        | 하는 일                                                             | 로컬에서 같은 검사                                         |
| ----------- | ------------------------------------------------------------------- | ---------------------------------------------------------- |
| `check-all` | 타입 검사 + 린트 + 포맷 검사                                        | `npm run check-all`                                        |
| `test`      | 단위 테스트 + 커버리지 임계값(라인 90%·분기 80%), 리포트 아티팩트   | `npm run test:coverage`                                    |
| `build`     | 스텁 노션으로 일반 빌드 + 공개 프로젝트 상세가 정적 생성됐는지 확인 | `npm run test:build`                                       |
| `e2e`       | Playwright E2E (시나리오 4종 × 375px·1280px, 노션은 로컬 스텁 서버) | `npm run test:e2e:install`(최초 1회) 후 `npm run test:e2e` |

- **실제 노션 시크릿을 쓰지 않습니다.** 빌드·E2E는 로컬 노션 스텁 서버(`tests/e2e/notion-stub`)와 형식만 맞는 가짜 환경값으로 돌아가며, 워크플로는 `secrets`를 쓰지 않아 포크 PR에서도 유출될 값이 없습니다. 권한은 `contents: read`뿐입니다.
- **Node 22 LTS**로 실행합니다 (`.nvmrc`). 로컬이 다른 버전이어도 동작하지만 CI와 같은 조건으로 확인하려면 22를 쓰세요.
- 같은 브랜치에 연속으로 푸시하면 이전 실행은 취소됩니다 (`main`은 취소하지 않음).
- E2E가 실패하면 Actions 실행 화면의 **Artifacts → `playwright-e2e`**(7일 보관)에서 HTML 리포트와 trace를 받을 수 있습니다. 커버리지 리포트는 `coverage-report`입니다.
- `build` 작업을 따로 두는 이유: 상세 페이지의 `generateStaticParams`는 노션 오류를 삼켜 빌드가 조용히 통과하므로, 스텁이 떠 있는 상태에서 빌드하고 정적 생성된 상세 경로가 실제로 있는지 직접 확인합니다.
- **Dependabot**(`.github/dependabot.yml`)이 매주 월요일(09:00 KST) npm 의존성과 GitHub Actions 버전을 점검해 PR을 올립니다. `next`+`eslint-config-next`, `@notionhq/client`, `zod`는 각각 한 PR로 묶이고, 나머지는 패키지마다 개별 PR입니다. PR은 위 CI가 자동으로 검증합니다.

### 소유자 설정 (저장소 설정이라 코드로 할 수 없음)

1. **브랜치 보호**: GitHub → Settings → Branches → `main` 규칙에서 *Require status checks to pass before merging*을 켜고 `check-all`·`test`·`build`·`e2e`를 필수로 지정합니다 (워크플로가 한 번 실행된 뒤에 목록에 나타납니다). 작업 이름을 바꾸면 이 설정도 함께 바꿔야 합니다.
2. **Vercel 연동**: Vercel Git 연동은 CI와 별개로 동작합니다. 필수 체크를 지정하면 CI가 통과한 PR만 `main`에 합쳐지고, 합쳐진 뒤 Vercel이 배포합니다. 환경변수(`NOTION_API_KEY` 등)는 Vercel에만 등록하고 GitHub에는 등록하지 않습니다.

## 🚢 배포 및 운영 (Vercel)

배포 단계와 점검 항목은 `tasks/023-vercel-deploy.md`를 참고하세요. `main` 푸시는 Production, 그 외 브랜치·PR은 Preview 배포입니다.

### 노션 수정 후 반영 방법

| 방법                   | 반영 시점          | 사용 시점                                          |
| ---------------------- | ------------------ | -------------------------------------------------- |
| 자동 (ISR)             | 최대 약 300초(5분) | 기본. 아무것도 하지 않아도 됩니다                  |
| 재검증 API (`curl`)    | 즉시               | 위 '온디맨드 재검증'의 `curl`로 소유자가 직접 호출 |
| 노션 버튼 자동화(웹훅) | 즉시 (연동 시)     | 본문 형식 확인 후 연동했을 때만 (위 안내 참고)     |

300초 만료 후 **첫 요청은 이전 값**을 받고 그다음 요청부터 새 값이 나옵니다 (stale-while-revalidate). 새로고침 후에도 안 바뀌면 아래 '장애 시 확인 순서'를 따릅니다.

### 시크릿 교체

- **`REVALIDATE_SECRET`**: 새 값 생성(`openssl rand -hex 32`) → Vercel 환경변수 교체 → **재배포 필요** (환경변수는 새 배포부터 적용) → 노션 자동화 헤더·소유자의 `curl` 스크립트도 **같은 값으로 함께 교체**. 재배포 전후로 이전 값은 401이 되므로 교체 순서를 맞춥니다.
- **`NOTION_API_KEY`**: 노션 Integration 설정에서 토큰 재발급 → Vercel 환경변수 교체 → 재배포. 재배포 전까지는 이전 토큰이 무효라 노션 재조회가 실패하며, 이미 캐시된 데이터가 유지되거나(캐시 있음) 에러 UI가 표시됩니다(캐시 없음). 교체 직후 바로 재배포하세요.
- 교체 후 `curl`로 새 시크릿 200 / 이전 시크릿 401을 확인합니다.

### 장애 시 확인 순서

1. **노션 API 상태**: 노션 서비스 장애 여부(공식 상태 페이지) 확인. 장애면 캐시된 데이터가 유지될 수 있고 복구되면 자동 반영됩니다.
2. **키·DB 공유 설정**: Integration 토큰 유효성, DB(데이터베이스)가 해당 Integration에 공유(연결)되어 있는지, `NOTION_DATABASE_ID`가 맞는지, 속성 이름이 변경되지 않았는지 확인합니다.
3. **Vercel 빌드·함수 로그**: Deployments → 빌드 로그(환경변수 검증 오류는 `NOTION_API_KEY는 필수입니다` 등으로 표시), Logs → 런타임 함수 로그(조회 실패·재검증 로그)를 확인합니다.
4. **캐시·재검증**: 재검증 API로 `{"tag":"projects"}`를 호출해 캐시를 비우고 다시 확인합니다. 401이면 시크릿, 400이면 본문 형식, 429이면 호출 빈도를 확인합니다.
5. 최근 배포 이후 문제가 시작됐다면 아래 롤백을 먼저 적용하고 원인을 조사합니다.

### 프리뷰 배포 (noindex)

Preview 배포(`VERCEL_ENV=preview`)는 `robots.txt`가 `Disallow: /`로 전체 차단되어 검색엔진에 색인되지 않습니다. 프리뷰는 `NEXT_PUBLIC_BASE_URL`이 없어 canonical·OG가 프리뷰 주소를 가리키며, 재검증 API는 시크릿이 없어 항상 401입니다. Vercel 배포 보호(Deployment Protection) 설정도 함께 유지하세요.

### 롤백

Vercel 대시보드 → Deployments에서 정상이던 이전 Production 배포를 선택해 **Promote to Production(Instant Rollback)** 합니다. 데이터 원본은 노션이므로 롤백으로 유실되는 데이터는 없습니다. 환경변수를 바꾼 뒤 롤백하면 이전 배포 시점의 `NEXT_PUBLIC_*`·정적 페이지가 그대로 쓰이므로, 문제 해결 후 최신 배포로 다시 올립니다.

## 📋 개발 상태

- ✅ Phase 1 일부: 기존 견적서 코드 정리, `Project` 타입·서비스 변환
- 🔄 Phase 1~2: 캐시/서비스 구현 마무리, 목록·필터·홈 UI
- ⏳ Phase 3~4: 상세 페이지·블록 렌더러, SEO·접근성·재검증 API·배포

## 📖 문서

- [PRD 문서](./docs/PRD.md) - 상세 요구사항
- [개발 로드맵](./docs/roadmap/ROADMAP_v1.md) - 개발 계획
- [개발 가이드](./CLAUDE.md) - 개발 지침
