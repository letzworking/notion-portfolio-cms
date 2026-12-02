# Task 023: Vercel 배포 및 운영 설정

> 기준: `docs/ROADMAP.md` Phase 5 / 예상 1~1.5일 / 관련 기능: F010, F011, F013, 비기능 요구(성능·보안) / 상태: 배포 전 준비 완료 · 선행 조건 대기
> 선행: Task 011(캐싱·ISR), Task 015(통합 E2E), Task 017(재검증 API), Task 019(Phase 4 회귀), Task 020(SEO·OG), Task 022(성능). 참고 예시: `tasks/020-seo-og-meta.md`, `tasks/022-performance.md`

## 개요

Vercel에 프로젝트를 연결해 프로덕션에 배포하고, 환경변수·도메인·`NEXT_PUBLIC_BASE_URL`을 반영한 뒤 **프로덕션 URL에서** 핵심 시나리오(Task 015·019·020)를 스모크 재검증한다. 로컬에서 미뤄 둔 두 가지 실측, 즉 **노션 수정 → 5분 이내 반영(성공 지표)** 과 **Lighthouse 배포 환경 재측정**을 이 Task에서 마무리한다. 운영 절차(즉시 반영 방법·시크릿 교체·장애 시 확인 순서)는 README에 문서화한다. 이 Task는 사용자 인증·결정이 필요한 외부 서비스 작업이 포함되어 있어, **배포 전 준비(문서·점검·로컬 사전 검증)** 와 **배포 실행(선행 조건 해소 후)** 으로 나눈다. 배포 전 준비는 완료되었다.

## 현재 상태 (코드·빌드 확인, 배포 전)

- **`vercel.json`**: `{"buildCommand": "npm run build", "framework": "nextjs", "outputDirectory": ".next"}` 3개 키뿐이다. 세 값 모두 Vercel의 Next.js 자동 감지 기본값과 같아 **현재 효과가 없다**(아래 "vercel.json 점검" 참고). `regions`·`headers`·`crons` 없음. `.vercel/` 디렉터리는 없고(프로젝트 미연결), `.gitignore`에 `.vercel`·`.env*.local`이 이미 들어 있다.
- **`next.config.ts`**: `poweredByHeader: false`, `htmlLimitedBots: /.*/`(Task 022), `images.remotePatterns`(`OPTIMIZED_IMAGE_HOSTS`), `optimizePackageImports: ['lucide-react']`, 전 경로(`/(.*)`) 보안 헤더 4종(`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: origin-when-cross-origin`, `X-XSS-Protection: 1; mode=block`). CSP·`Permissions-Policy`는 없다. HSTS는 Vercel이 `*.vercel.app`·연결 도메인(https)에 자동으로 붙인다.
- **환경변수 사용처**
  - `src/lib/env.ts`(zod 파싱, `import` 시점에 즉시 실행): `NOTION_API_KEY`(필수, `secret_`/`ntn_` 접두), `NOTION_DATABASE_ID`(필수, 32자), `NEXT_PUBLIC_BASE_URL`(선택, **`.url()` 검증** — 미설정은 `http://localhost:3000` 기본값, **빈 문자열은 `Invalid URL`로 실패**), `REVALIDATE_SECRET`(선택, 빈 문자열은 미설정 취급, 값이 있으면 16자 이상), `VERCEL_URL`(선택). 이 파일은 `src/lib/notion.ts`와 `src/app/api/revalidate/route.ts`가 import한다.
  - `src/lib/site-url.ts`(`env.ts`를 import하지 않음): `NEXT_PUBLIC_BASE_URL` → `VERCEL_URL`(https 부여) → `http://localhost:3000` 순. 빈 문자열·잘못된 값은 건너뛰고 다음 후보를 쓴다. `metadataBase`·`sitemap`·`robots`·canonical·OG가 이 값을 공유한다. **`VERCEL_URL`은 프로덕션 별칭이 아니라 배포별 고유 URL**(`<project>-<hash>-<team>.vercel.app`)이므로, 프로덕션에서 `NEXT_PUBLIC_BASE_URL`을 안 넣으면 sitemap·canonical·OG가 배포별 URL을 가리키는 문제가 생긴다.
  - `src/app/robots.ts`: `process.env.VERCEL_ENV === 'preview'`이면 `Disallow: /` 전체 차단(sitemap·host 생략). Production·로컬은 `Allow: /`, `Disallow: /api/`, `Sitemap: {baseUrl}/sitemap.xml`. `VERCEL_ENV`는 Vercel 시스템 환경변수로, 프로젝트 설정의 "Automatically expose System Environment Variables"(기본 켜짐)가 꺼져 있으면 비어 프리뷰 차단이 동작하지 않는다.
- **빌드 시 노션 조회가 일어난다 → 빌드 단계에도 노션 환경변수가 필요**: `src/app/projects/[id]/page.tsx`의 `generateStaticParams`가 `getProjects()`를 호출하고(실패하면 `[]`로 폴백), `src/app/sitemap.ts`가 `getProjects()`를 호출한다(실패하면 정적 두 URL로 폴백, `revalidate = 300`). 그러나 폴백 이전에 **`env.ts` 파싱이 "Collecting page data" 단계에서 `/api/revalidate` 라우트 모듈을 로드하며 던지므로**, 노션 환경변수가 없으면 폴백에 도달하기 전에 빌드가 실패한다(아래 사전 검증 기록). 즉 Vercel 환경변수의 `NOTION_API_KEY`·`NOTION_DATABASE_ID`는 **Build 단계에 노출**되어야 한다(Vercel 환경변수는 기본적으로 빌드·런타임 모두 노출). 빌드 중에 노션 API가 호출되므로 빌드 로그에 JSON 로그(`프로젝트 목록 조회 성공` 등)가 찍힌다.
- **라우트·캐시**(로컬 빌드 로그, 2026-12-02): `/` ○ 정적(5m), `/projects` ƒ 동적(`searchParams`), `/projects/[id]` ● SSG 3건(5m), `/sitemap.xml` ○(5m), `/robots.txt`·`/opengraph-image` ○, `/api/revalidate` ƒ. First Load JS 공유 174 kB. ISR 주기 `revalidate = 300`(`constants.ts`의 `REVALIDATE_SECONDS`와 동일, 페이지별 리터럴), `unstable_cache` 300초 + 태그(`projects`, `project:{id}`).
- **재검증 API**(`POST /api/revalidate`): rate limit(429) → 시크릿(401, `x-revalidate-secret` 또는 `Authorization: Bearer`, 쿼리 미지원) → 본문 크기(**1024바이트 초과·빈 본문은 400**)·JSON 파싱·zod 검증(**`.strict()`: `tag`·`path` 외 필드가 있으면 400**) → `revalidateTag`/`revalidatePath`(200). rate limit은 인메모리라 서버리스 인스턴스마다 따로 센다.
- **`src/lib/site-config.ts`**: 소유자 값이 **자리표시 그대로**(`홍길동`, `hello@example.com`, `https://github.com/your-id`). 홈·푸터·메타에 노출된다. 배포 전 교체 필요(선행 조건 ①).
- **로컬 `.env.local`**: 환경변수 4종이 들어 있다(값은 이 문서에 기록하지 않는다). 운영 시크릿은 Vercel 환경변수에만 두고 문서·로그·커밋에 남기지 않는다.
- **CLAUDE.md·README와 코드의 불일치 없음**(README는 이 Task에서 운영 절차를 보강).

## 설계 메모 (구현 전 확인)

- **배포 방식**: GitHub 원격(`letzworking/notion-portfolio-cms`) 연동 방식을 기본으로 한다. `main` 푸시 = Production 배포, 그 외 브랜치·PR = Preview 배포. 프로젝트 연결 시 **Root Directory 확인**: 이 저장소 루트가 `courses/cms-web`가 아니라 상위 모노레포일 수 있으므로(작업 경로 `courses\cms-web`), 원격 저장소 루트에 `package.json`이 있는지 먼저 확인하고, 없다면 Vercel의 Root Directory를 해당 하위 폴더로 지정한다.
- **오픈 이슈 4(도메인·플랫폼)**: 기본안은 Vercel 기본 도메인(`<project>.vercel.app`). 프로젝트 이름은 연결 전에 정하면 URL을 미리 알 수 있어 `NEXT_PUBLIC_BASE_URL`을 첫 배포부터 올바른 값으로 넣을 수 있다(첫 배포 후 도메인이 달라지면 값 수정 → **재빌드 필요**: `NEXT_PUBLIC_*`는 빌드 시점에 번들·정적 페이지에 반영된다). 커스텀 도메인을 쓰기로 하면 DNS 설정이 추가되고 `NEXT_PUBLIC_BASE_URL`을 그 도메인으로 한다.
- **환경변수 범위**: `NEXT_PUBLIC_BASE_URL`은 **Production에만** 등록하고 Preview에는 넣지 않는다(Preview는 `VERCEL_URL` 폴백으로 자기 자신의 URL을 쓰고, 그래야 프리뷰의 canonical·OG가 프로덕션을 가리키지 않는다). `NOTION_*`는 Production·Preview 모두(프리뷰도 노션을 읽어야 렌더된다; 읽기 전용 토큰). `REVALIDATE_SECRET`은 Production만(프리뷰는 미설정 → 재검증 API 모두 401). **빈 값으로 등록하지 않는다** — 특히 `NEXT_PUBLIC_BASE_URL`의 빈 문자열은 빌드를 깨뜨린다(사전 검증 참고).
- **프리뷰 노출 방어 2중화**: Vercel Deployment Protection(기본 Vercel Authentication, 프리뷰 접근 자체를 로그인 필요로 제한)과 `robots.ts`의 프리뷰 `Disallow: /`를 함께 쓴다. 프리뷰 응답 헤더에 `X-Robots-Tag: noindex`는 Vercel이 프리뷰에 자동으로 붙인다(동작은 배포 후 실측으로 확인). 프로젝트 설정에서 시스템 환경변수 노출이 켜져 있는지 확인한다.
- **Lighthouse 재측정**: Task 022와 같은 방식(`npx lighthouse@12` 일회성, 의존성 추가 금지, Playwright Chromium을 `CHROME_PATH`로 지정, 페이지당 모바일·데스크톱 3회 중앙값)으로 **프로덕션 URL**을 측정한다. 로컬(localhost)과 달리 실제 네트워크·CDN·함수 콜드 스타트가 포함되므로 수치 차이는 환경 차이로 해석하고 90 미만이면 원인(함수 리전, 콜드 스타트, 노션 캐시 미스 등)을 기록한다. 산출물은 스크래치 디렉터리에 둔다.
- **300초 실측 방법(성공 지표)**: 노션 데이터를 직접 수정해야 하므로 사용자 승인 하에 진행한다. 임시 수정(예: 공개 프로젝트 1건의 `한 줄 요약`에 식별 문자열 추가) → 시각 T0 기록 → 프로덕션 홈·목록·상세를 주기적으로 조회해 반영 시각 T1 기록 → T1 − T0 ≤ 5분 확인 → **즉시 원복**하고 원복도 반영되는지 확인. ISR(stale-while-revalidate)은 만료 후 **첫 요청이 옛 값**을 받고 그다음 요청부터 새 값이 오므로 "첫 요청 이후 새로고침 1~2회"까지 포함해 판정한다. 최악 지연은 TTL 300초 + 재생성 시간이다.
- **재검증 API 프로덕션 확인**: 실제 시크릿으로 200을 확인하는 호출은 사용자 터미널에서 직접 하거나, 시크릿을 환경변수로만 주입해 실행한다(명령 기록에 값이 남지 않도록 `$REVALIDATE_SECRET` 변수 사용, 출력에 시크릿 미포함). 401은 시크릿 없이 호출해 확인한다. 200 호출은 캐시를 비우므로 직후 첫 요청이 느릴 수 있다.
- **노션 웹훅(오픈 이슈 5 후속) — 문서화만, 코드 변경은 사용자 결정 후**: 노션 자동화의 "웹훅 보내기"는 커스텀 헤더(`x-revalidate-secret`)를 지원하지만 **본문은 사용자 정의가 불가하고 형식이 공식 문서화되어 있지 않다**. 현재 API는 본문이 `{"tag":"projects"}`(`tag`·`path`만, `.strict()`)여야 하고 1024바이트를 넘거나 비어 있으면 400이므로, 노션이 보내는 본문 그대로는 **400이 될 가능성이 크다**(노션 페이지 속성 payload는 1KB를 넘을 수 있음). 선택지(옵션, 이 Task에서는 구현하지 않음):
  - **A. 쿼리스트링 `?tag=projects` 지원 + 알 수 없는 본문 무시(권장 후보)**: 시크릿은 계속 헤더로만 받고(쿼리 시크릿 금지 유지), 대상 지정만 쿼리로 허용한다. 쿼리의 `tag`는 기존 화이트리스트(`projects`·`project:{id}`)로 검증하고, 이때 본문은 읽지 않거나(1KB 한도 우회 방지가 아니라 한도 검사 자체를 건너뜀) 무시한다. 변경 범위: `route.ts`·`revalidate-request.ts`·단위 검증, README 갱신. 보안 영향: 쿼리로 바뀌는 건 "무엇을 재검증하나"뿐이며 시크릿 헤더·화이트리스트·rate limit은 그대로.
  - **B. 본문 파싱 실패 시 기본값(`tag: projects`)으로 폴백**: 구현이 가장 단순하지만 유효성 검증이 느슨해져 잘못된 요청이 조용히 성공으로 처리된다. 비권장.
  - **C. 중계기**: 자동화 도구(Make·Zapier 등)나 별도 서버리스 함수가 노션 웹훅을 받아 올바른 본문으로 재검증 API를 호출. 외부 서비스·비용·시크릿 보관처가 늘어난다.
  - **D. 연동 안 함**: 300초 자동 반영 + 소유자가 필요할 때 `curl`(또는 단축 명령)로 수동 재검증. 현 기본안(오픈 이슈 5)과 동일하며 추가 작업이 없다.
  - 어느 쪽이든 **노션 화면에서 실제 요청 본문을 확인**(예: 일시적으로 요청 수신 확인용 엔드포인트로 보내 보거나 노션 자동화 실행 기록 확인)한 뒤 결정한다.
- **보안 헤더**: 현재 4종이 이미 `next.config.ts`에 있어 `vercel.json`에서 중복 정의하지 않는다(중복 시 어느 쪽이 적용되는지 모호). 보완 제안(`Permissions-Policy`, deprecated된 `X-XSS-Protection` 제거 검토, CSP 도입 여부)은 아래 점검 결과에 제안으로만 기록한다.
- **롤백**: Vercel 대시보드의 Deployments에서 이전 Production 배포를 "Promote to Production"(Instant Rollback)로 되돌린다. 데이터는 노션이 원본이라 롤백으로 유실되는 것이 없다. 단, 롤백된 배포의 빌드 시점 `NEXT_PUBLIC_*`·정적 페이지가 그대로 쓰이므로 환경변수를 바꾼 뒤 롤백하면 불일치가 생길 수 있다는 점을 README에 적는다.
- **범위 외**: 코드 기능 변경, 디자인 변경, 커스텀 도메인 구매·DNS(결정 시 추가 단계), 분석·모니터링 도구 도입(MVP 이후), Noto Sans KR 적용 여부(Task 022 이관 사항).

## 선행 조건 (차단 항목)

아래가 해소되기 전에는 배포 실행 단계(구현 단계 3 이후)를 진행하지 않는다.

- [ ] ① **`src/lib/site-config.ts` 소유자 값 교체(사용자)**: `owner.name`(홍길동), `owner.email`(hello@example.com), `owner.githubUrl`(github.com/your-id), 필요 시 `role`·`intro`를 실제 값으로 바꾼다. 자리표시 값이 프로덕션에 그대로 공개되면 안 된다. **현재 교체되지 않았으며 이 Task의 준비 단계에서도 수정하지 않았다.**
- [ ] ② **오픈 이슈 4 결정(사용자)**: 도메인·배포 플랫폼 확정(기본안: Vercel 기본 도메인 `<project>.vercel.app`). 결정 후 `docs/ROADMAP.md` 결정 표를 갱신한다. 커스텀 도메인이면 도메인 소유 여부와 DNS 접근 권한 확인.
- [ ] ③ **Vercel 계정 로그인·프로젝트 연결(사용자 직접)**: Vercel 계정 준비, GitHub 저장소(`letzworking/notion-portfolio-cms`) 연결, Root Directory 확인. 인증이 필요해 에이전트가 대신하지 않는다.
- [ ] ④ **환경변수 4종 Vercel 등록(사용자 직접)**: `NOTION_API_KEY`, `NOTION_DATABASE_ID`, `NEXT_PUBLIC_BASE_URL`(Production만), `REVALIDATE_SECRET`(Production만, 운영용으로 **새로 생성** — 로컬 값 재사용 금지). 값은 로컬 `.env.local`에 있으나 이 문서·로그·커밋에 기록하지 않는다. `NOTION_*`는 **Build 단계에 노출**(기본값)되어야 한다. Sensitive(민감) 환경변수로 등록할 것을 권장한다. 빈 값 등록 금지.
- [x] ⑤ **노션 자동화 웹훅 — 보류로 결정 (2026-12-02, 해당 없음)**: 웹훅은 연동하지 않고 수동 재검증(`curl`)만 사용한다. 아래 옵션 D에 해당하며 코드 변경(옵션 A·B)과 단계 9는 진행하지 않는다. 필요해지면 재개한다. (이하 원래 설명) 웹훅 연동을 하기로 한 경우에 한한다. 노션은 커스텀 헤더를 지원하지만 본문은 정의할 수 없고 형식이 문서화되어 있지 않다. 현 API는 본문 `{"tag":"projects"}`가 필요해 그대로는 400일 가능성이 크다. 설계 메모의 옵션 A~D 중 결정한다(코드 변경이 필요한 A·B는 별도 승인 후 진행). 연동하지 않기로(D) 결정하면 이 항목은 "해당 없음"으로 닫고 수동 재검증 절차만 README에 둔다.

## 관련 파일

- [ ] `vercel.json` (점검 결과에 따라 정리: 기본값과 같은 3개 키 제거 또는 리전만 유지 — **사용자 확인 후** 수정)
- [ ] `next.config.ts` (보안 헤더 보완 제안 반영 여부 — 사용자 확인 후)
- [ ] `src/lib/site-config.ts` (선행 조건 ①, 사용자가 교체)
- [ ] `README.md` (운영 절차: 즉시 반영, 시크릿 교체, 장애 확인 순서, 환경변수 표, 프리뷰 noindex, 롤백)
- [ ] `docs/ROADMAP.md` (Task 023 항목 갱신, 오픈 이슈 4·5 결정 반영, Phase 5 완료 기준 체크)
- [ ] `.env.local.example` (환경변수 적용 범위 안내 주석 보강 — 필요 시)
- [ ] `src/app/api/revalidate/route.ts`, `src/lib/utils/revalidate-request.ts` (웹훅 옵션 A 채택 시에만, 사용자 승인 후)

## vercel.json 점검 결과 (제안만 기록, 파일은 수정하지 않음)

- **불필요한 항목**: `framework: "nextjs"`(자동 감지 동일), `buildCommand: "npm run build"`(Vercel은 Next.js에서 `package.json`의 `build` 스크립트를 기본 실행하므로 동일), `outputDirectory: ".next"`(Next.js 기본값과 동일). 세 항목 모두 제거해도 동작이 같다. 오히려 `outputDirectory`를 명시하면 프레임워크 프리셋과 충돌할 여지가 있어 제거가 안전하다. `build` 스크립트의 `--turbopack`은 Vercel에서도 지원되며 로컬 빌드와 동일하게 동작한다.
- **제안 ①(권장)**: 위 3개 키를 제거하고 리전만 남기거나 `{}`/`$schema`만 둔다. 설정이 없으면 `vercel.json` 파일 자체를 삭제해도 된다. 변경 시점은 사용자 확인 후.
- **리전 권장안**: Vercel 서버리스 함수 기본 리전은 미국 동부(`iad1`, 워싱턴 DC)다(대시보드 Settings → Functions에서 실제 값 확인). 후보는 서울 `icn1`.
  - 대상: **함수가 실행되는 경로**는 `/projects`(요청마다 실행되는 동적 라우트), `/api/revalidate`, ISR 재생성(5분마다 1회)이다. 정적 홈·상세·sitemap은 CDN에서 나가므로 리전 영향이 작다.
  - `icn1` 이점: 방문자(한국 소유자·한국 방문자 위주 가정)↔함수 왕복이 미국 동부 대비 크게 줄어 `/projects` TTFB가 개선된다(대략 수백 ms 단위 차이가 날 수 있으나 **실측 전 추정**).
  - `icn1` 단점: 노션 API 서버가 미국에 있어 **캐시 미스 시**(5분마다 1회 + 재검증 직후 + 빌드/ISR 재생성) 함수↔노션 왕복이 길어진다. 상세 본문 조회는 블록 재귀 조회·동시성 3이라 미스 비용이 목록보다 크다. 다만 `/projects`는 `unstable_cache`로 대부분 히트하므로 방문자 체감은 방문자↔함수 구간이 지배적이다.
  - **권장**: 방문자가 국내 중심이므로 `"regions": ["icn1"]`을 1순위로 제안하되, 적용 전후로 프로덕션 `/projects`·상세의 TTFB(캐시 히트/미스 각각)를 측정해 비교하고 악화되면 기본 리전으로 되돌린다. 요금제에 따라 선택 가능한 리전 수·가용 리전이 다르므로 대시보드에서 먼저 확인한다. 측정 없이 확정하지 않는다.
- **보안 헤더**: `X-Frame-Options`·`X-Content-Type-Options`·`Referrer-Policy`·`X-XSS-Protection`이 **이미 `next.config.ts`에 있다**(전 경로). `vercel.json`에 중복하지 않는다. 보완 제안(모두 선택): ⓐ `Permissions-Policy`(카메라·마이크·위치 비활성) 추가, ⓑ `X-XSS-Protection`은 최신 브라우저에서 무시되는 deprecated 헤더라 제거 또는 `0` 검토, ⓒ CSP는 Next 인라인 스크립트·`next/image` 외부 이미지 호스트·노션 파일 URL과 충돌 가능성이 있어 MVP에서는 도입하지 않고 후속 과제로 둔다, ⓓ HSTS는 Vercel이 자동 처리.
- **캐시 헤더**: 정적 에셋 `immutable 1년`, HTML `s-maxage=300, stale-while-revalidate`(Next 기본). 추가 `headers` 불필요.
- **기타**: `crons`(주기 재검증 불필요, ISR 300초로 충족), `rewrites`·`redirects`(www ↔ apex는 커스텀 도메인 결정 시 대시보드에서 설정) 불필요.

## 배포 전 사전 검증 (로컬, 2026-12-02)

- `npm run check-all`(typecheck + lint + format:check) 통과.
- `npm run build`(`.env.local` 사용) 통과: 정적 페이지 13/13 생성, 노션 조회 성공 3건, 라우트 표는 "현재 상태" 참고. 빌드 로그에 노션 조회 JSON 로그가 찍힌다(빌드 단계 노션 호출 확인).
- **노션 환경변수 없이 빌드(프로세스 환경변수로 `NOTION_API_KEY=`·`NOTION_DATABASE_ID=` 비움, `.env.local` 미수정)**: **빌드 실패**(exit 1). "Collecting page data" 단계에서 `ZodError`(`NOTION_API_KEY는 필수입니다`, `"secret_" 또는 "ntn_"로 시작해야 합니다`, `NOTION_DATABASE_ID는 필수입니다`, `32자여야 합니다`) 후 `[Error: Failed to collect page data for /sitemap.xml]`. 스택 끝은 `.next/server/app/api/revalidate/route.js`(`env.ts` import). 즉 `generateStaticParams`·sitemap의 try/catch 폴백으로는 막지 못하고 **Vercel Build 환경에 노션 변수가 반드시 있어야** 한다. 오류 메시지가 환경변수 누락임을 알려 주므로 원인 파악은 쉽다.
- **`REVALIDATE_SECRET`을 빈 값으로 둔 빌드**: 통과(미설정 취급 — 배포 후 재검증 API는 항상 401).
- **`NEXT_PUBLIC_BASE_URL`을 빈 문자열로 둔 빌드**: **실패**(`NEXT_PUBLIC_BASE_URL` `Invalid URL`, `/api/revalidate`·`/sitemap.xml` 수집 단계). `env.ts`의 `.url().optional().default()`는 **미설정(undefined)** 만 기본값으로 대체하고 빈 문자열은 거절한다(반면 `site-url.ts`는 빈 값도 건너뛰고 폴백한다 — 두 파일의 동작이 다르다). Vercel에 값을 비워 등록하면 빌드가 깨지므로 **등록하지 않거나 올바른 URL만 넣는다**. 코드 개선 후보(빈 문자열 → 미설정 취급, `REVALIDATE_SECRET`과 동일 처리)는 이 Task에서 변경하지 않고 제안으로 남긴다.
- 위 확인 후 `.env.local` 기준 빌드로 복원해 통과 확인(`.next`는 빌드 산출물, git 미추적). `git status` 변경 없음(작업 파일·README·ROADMAP 제외).

## 수락 기준

- [ ] 선행 조건 ①~⑤가 모두 해소(또는 ⑤ 해당 없음으로 종결)되었다
- [ ] Vercel 프로젝트가 저장소와 연결되고 Production 배포가 성공한다(빌드 로그에 환경변수 오류·노션 조회 오류 없음)
- [ ] 환경변수 4종이 올바른 범위(Production/Preview)로 등록되어 있고 값이 문서·로그·커밋에 남지 않았다
- [ ] 프로덕션 도메인이 확정되고 `NEXT_PUBLIC_BASE_URL`이 그 도메인으로 반영되어 sitemap·robots·canonical·OG가 프로덕션 도메인 기준이다
- [ ] 프로덕션 URL에서 Task 015·019·020 핵심 시나리오가 통과한다
- [ ] 프로덕션 재검증 API가 시크릿 없이 401, 올바른 시크릿으로 200이다
- [ ] 노션 수정 → 프로덕션 반영이 5분 이내임을 실측했다(성공 지표) 그리고 임시 수정은 원복되었다
- [ ] 프리뷰 배포가 `noindex`(robots `Disallow: /`)이고 프리뷰 URL이 프로덕션 도메인을 가리키지 않는다
- [ ] Lighthouse를 프로덕션 URL에서 재측정해 3페이지 모바일·데스크톱 성능·접근성·SEO 90 이상(미달 시 원인·이관 기록)
- [ ] README에 운영 절차(즉시 반영, 시크릿 교체, 장애 확인 순서, 환경변수 표, 프리뷰 noindex, 롤백)가 문서화되어 있다
- [ ] `vercel.json`이 점검 결과에 따라 정리되었다(또는 유지 사유 기록)
- [ ] `npm run check-all` 통과
- [ ] `npm run build` 통과
- [ ] 프로덕션 전 페이지·RSC 페이로드에 비공개 필드(`비고`·`소스 위치`·`문서 위치`·`09 문서`·`마지막 동기화`) 노출 0건

## 구현 단계

- [x] 1. 배포 전 준비: 현재 상태 조사, `vercel.json`·보안 헤더·리전 점검, 작업 파일·README 운영 절차 작성, 로컬 `check-all`·`build`·노션 환경변수 누락 빌드 검증 (코드·`vercel.json` 수정 없음)
- [ ] 2. 선행 조건 ①~⑤ 해소(사용자): `site-config.ts` 값 교체, 도메인·플랫폼 결정, Vercel 로그인·프로젝트 연결, 환경변수 등록, 웹훅 본문 확인·방식 결정
- [ ] 3. 사용자 확인 후 `vercel.json` 정리(리전 포함 여부 결정), 필요 시 보안 헤더 보완
- [ ] 4. Production 배포 및 빌드 로그 확인(노션 조회 성공, 환경변수 오류 없음), 첫 배포 후 도메인이 확정값과 다르면 `NEXT_PUBLIC_BASE_URL` 수정 → 재배포
- [ ] 5. 프리뷰 배포 확인(브랜치/PR 푸시): `robots.txt` 전체 차단, canonical·OG가 프리뷰 URL 기준
- [ ] 6. 프로덕션 스모크 테스트(Playwright MCP) 및 재검증 API 401/200 확인
- [ ] 7. 노션 수정 → 반영 시간 실측(5분 이내) 후 원복 확인
- [ ] 8. Lighthouse 프로덕션 재측정, 결과·한계 기록
- [ ] 9. (웹훅 연동 결정 시) 선택한 옵션 구현 및 노션 자동화 실제 호출 검증
- [ ] 10. ROADMAP Task 023·Phase 5 완료 기준·오픈 이슈 4·5 갱신, 변경 사항 요약 작성

## 테스트 체크리스트 (Playwright MCP)

> 프로덕션 URL 기준. 노션 데이터는 사용자 승인 하에 임시 수정 후 반드시 원복한다. 시크릿 값은 어떤 로그·스크린샷·문서에도 남기지 않는다.

**정상**

- [ ] 홈(`/`): 소개(소유자 실제 값)·대표 프로젝트·"프로젝트 전체 보기" 링크 정상, 자리표시 값(`홍길동`·`hello@example.com`·`your-id`) 노출 0건
- [ ] 목록(`/projects`): 공개 프로젝트만 노출, 상태·언어·키워드 필터 동작(`?q=`·`?status=`·`?lang=`), 칩 해제, 결과 건수 표시(Task 015·016 시나리오)
- [ ] 상세(`/projects/[id]`): 속성·링크·노션 본문 블록 렌더링, 이전/다음 이동, 목록 → 상세 2클릭 이내(Task 015·018·019 시나리오)
- [ ] 다크모드 토글·새로고침 후 유지, 반응형(375px·768px·1280px), 건너뛰기 링크·키보드 포커스(Task 021 유지)
- [ ] `sitemap.xml`: 모든 URL이 프로덕션 도메인(`NEXT_PUBLIC_BASE_URL`)으로 시작, 공개 프로젝트 상세만 포함, 비공개 id 없음
- [ ] `robots.txt`(프로덕션): `Allow: /`, `Disallow: /api/`, `Sitemap`·`Host`가 프로덕션 도메인
- [ ] OG·메타: 홈·상세의 `og:url`·`og:image`·canonical이 프로덕션 도메인 기준 절대 URL, 기본 OG 이미지(`/opengraph-image`)가 200으로 응답
- [ ] 보안 헤더: 응답에 `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, HSTS(Vercel 자동) 확인, `X-Powered-By` 없음
- [ ] **재검증 API 200**: 올바른 시크릿(`x-revalidate-secret`)으로 `{"tag":"projects"}` → 200 `ok: true`, 직후 홈·목록·상세가 최신 데이터(시크릿은 변수로만 주입)
- [ ] **노션 수정 → 5분 이내 반영(성공 지표)**: 임시 수정 T0 기록 → 반영 T1 기록 → T1−T0 ≤ 5분, 원복도 5분 이내 반영, 수정·원복 시각과 측정값을 결과에 기록
- [ ] **Lighthouse 프로덕션 재측정**: 홈·목록·상세 × 모바일·데스크톱 × 3회 중앙값, 성능·접근성·권장사항·SEO 90 이상, 로컬(Task 022 최종 표)과 비교
- [ ] 프리뷰 배포: `robots.txt`가 `Disallow: /`만 반환하고 `Sitemap` 없음, 프리뷰 응답에 noindex 신호(`X-Robots-Tag` 또는 robots) 확인, 페이지 canonical·OG가 프로덕션이 아닌 프리뷰 URL 기준

**오류**

- [ ] 재검증 API 시크릿 없음·틀린 값 → 401, GET → 405, 잘못된 본문(`{"tag":"foo"}`, 빈 본문, 알 수 없는 필드) → 400, 1KB 초과 본문 → 400, 연속 호출 과다 → 429(분당 10회 한도; 인스턴스별 인메모리라 정확한 임계는 환경에 따라 다를 수 있음). 모든 응답 `Cache-Control: no-store`, 응답·로그에 시크릿 미포함
- [ ] 존재하지 않는 경로·존재하지 않는 프로젝트 id·비공개 프로젝트 id → 404 페이지(프로덕션)
- [ ] 프리뷰에서 재검증 API → 401(프리뷰는 시크릿 미설정)
- [ ] (사용자 승인 시) 노션 장애 모사: 대시보드에서 임시로 잘못된 `NOTION_API_KEY`로 프리뷰를 배포해 에러 UI 확인 — 프로덕션 환경변수는 절대 건드리지 않는다
- [ ] 노션 키가 없는 환경변수로 빌드 시 실패 메시지(환경변수 누락)가 Vercel 빌드 로그에 명확히 보이는지 확인(실수로 누락했을 때 대비)

**경계**

- [ ] 필터 쿼리가 붙은 `/projects?status=…&lang=…&q=…`에서 응답·동작 정상, 존재하지 않는 언어·상태 값 전달 시 무시
- [ ] 방문 직전 재검증한 직후 첫 요청의 응답 지연(콜드·캐시 미스)이 허용 범위인지 측정해 기록
- [ ] `www`/기본 도메인 접근 경로가 일관되는지(커스텀 도메인 채택 시)
- [ ] `NEXT_PUBLIC_BASE_URL` 끝 슬래시·경로 포함 값을 넣어도 sitemap·OG URL이 이중 슬래시 없이 생성(`site-url.ts` 정규화 확인)

**공통**

- [ ] 프로덕션에서 콘솔 경고·에러 0건(의도적으로 호출한 401·404 `fetch` 제외)
- [ ] 보안: 프로덕션 홈·목록·상세 HTML과 RSC 페이로드에 비공개 필드 문자열 0건(상세 본문 표의 공개 헤더 셀 `비고` 제외, Task 022 기록 참고)
- [ ] 보안: 클라이언트 번들·HTML·응답 헤더에 `NOTION_API_KEY`·`REVALIDATE_SECRET` 값 0건(`NEXT_PUBLIC_` 접두가 없는 변수의 클라이언트 유출 없음)

## 테스트 결과

(배포 후 시나리오별 통과/실패, 재테스트 내역, 반영 시간 실측값, Lighthouse 표를 기록)

## 변경 사항 요약

(완료 후 작성: 추가·수정한 파일과 주요 결정)
