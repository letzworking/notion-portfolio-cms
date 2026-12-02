# Task 022: 성능 최적화 (Lighthouse 90+)

> 기준: `docs/ROADMAP.md` Phase 5 / 예상 1~1.5일 / 관련 기능: 비기능 요구(성능·SEO·접근성) / 상태: ✅ 완료
> 선행: Task 011(캐싱·ISR), Task 012~014(실데이터), Task 020(SEO·OG), Task 021(접근성). 참고 예시: `tasks/020-seo-og-meta.md`, `tasks/021-a11y-responsive-darkmode.md`

## 개요

프로덕션 빌드에서 Lighthouse(모바일·데스크톱)로 기준선을 측정하고, 렌더링 방식·이미지·폰트·클라이언트 번들·의존성을 점검해 **측정으로 효과가 확인된 최적화만** 적용한다. 완료 조건은 홈·목록·상세 3페이지의 Lighthouse **성능·접근성·SEO 각 90점 이상**과 공통 완료 조건이다. 기능·재검증(ISR 300초, 태그) 동작과 디자인은 바꾸지 않는다. 90점 미만 지표가 남으면 점수 맞추기용 꼼수 없이 원인과 한계를 기록한다.

## 현재 상태 (코드·빌드 확인, 최적화 전)

- **빌드 로그 라우트 표**: 홈 `/` ○ 정적(Revalidate 5m, 0 B / First Load 174 kB), `/projects` ƒ 동적(11.1 kB / 187 kB), `/projects/[id]` ● SSG(3건, 5m, 1.43 kB / 177 kB), `/_not-found` ○, `/opengraph-image`·`/robots.txt`·`/sitemap.xml` ○ 정적, `/api/revalidate` ƒ. **First Load JS 공유 264 kB**(공유 JS 청크 6개 약 151 kB gzip + CSS 2개 77.2 kB + 17.7 kB + 기타 18.4 kB).
- **`/projects`가 동적인 이유**: `searchParams`(`?status=&lang=&q=`)로 서버에서 필터링하기 때문(Next 15에서 `searchParams` 사용 = 동적). 데이터 조회는 `unstable_cache`(300초·태그)로 캐시되어 요청마다 노션을 호출하지 않는다(프로덕션 로컬 TTFB 약 19ms). 응답 헤더는 `Cache-Control: private, no-cache, no-store` (HTML은 캐시 안 됨, 데이터만 캐시).
- **정적 에셋 캐시**: `/_next/static/*`는 `Cache-Control: public, max-age=31536000, immutable`(Next 기본). 홈·상세 HTML은 `s-maxage=300, stale-while-revalidate`.
- **폰트(`src/app/layout.tsx`)**: `Noto_Sans_KR`(subsets `latin`, weight 400/500/700, `display: swap`, `preload: true`)와 `Geist_Mono`를 로드하고 `html`에 `--font-noto-sans-kr`, `body`에 `--font-geist-mono` 변수 클래스를 붙인다. **그러나 `globals.css`의 `--font-sans`는 `Libre Baskerville, serif`, `--font-mono`는 `IBM Plex Mono, monospace`이고 두 변수 어디에서도 참조되지 않는다.** 즉 두 폰트는 화면에 적용되지 않는데, 빌드 CSS에 `@font-face` 372개(Noto Sans KR 한글 슬라이스 × 3 weight)가 들어가 **렌더 차단 CSS가 약 229 kB(gzip 76 kB)**이고 `<link rel="preload">` 2건이 모든 페이지에서 폰트를 받아 간다. 실제 본문 글꼴은 시스템 serif 대체 글꼴이다.
- **클라이언트 컴포넌트(`'use client'`) 24개**: 앱 3(`error.tsx` ×3 — 필수), 레이아웃·공통 `error-state`, `nav-link`(활성 경로 표시), `filter-bar`(필수), `fallback-image`(이미지 오류 대체), `theme-provider`·`theme-toggle`, shadcn `ui` 14개(avatar·calendar·checkbox·dialog·dropdown-menu·form·label·popover·progress·select·separator·sheet·sonner·table·tooltip 중 일부). 상세는 구현 단계 1의 전수 목록 참고.
- **`Toaster`(sonner)**: `layout.tsx`에서 모든 페이지에 렌더되지만 `toast()` 호출이 코드 어디에도 없다(공유 JS 청크에 sonner 포함).
- **미사용 shadcn 컴포넌트·의존성 후보**: `calendar`(`react-day-picker`), `form`(`react-hook-form`·`@hookform/resolvers`), `popover`·`progress`·`sheet`·`table`·`tooltip`·`avatar`·`dialog`·`navigation-menu`·`alert`·`separator` 등 `src/components/ui/*` 중 앱 코드에서 import되지 않는 것. 트리셰이킹으로 번들에는 영향이 없을 가능성이 높으나 확인한다.
- **이미지**: 현재 실데이터 3건은 대표 이미지가 없다(`NoImage` 아이콘). 카드는 `sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"`, 상세 커버는 `priority`. `ProjectGrid`의 첫 카드 `priority` 전달 여부는 코드로 확인한다. 이미지가 없으므로 LCP 요소는 텍스트(제목 등)이다.
- **서드파티 스크립트·외부 요청**: 없음(분석·광고·외부 폰트 CDN 없음, `next/font`는 빌드 시 셀프호스팅).

## 설계 메모 (구현 전 확인)

- **측정 방법**: Lighthouse는 의존성에 추가하지 않고 `npx lighthouse@12`를 일회성으로 실행한다. Chrome은 Playwright가 받아 둔 Chromium(`%LOCALAPPDATA%\ms-playwright\chromium-*\chrome-win64\chrome.exe`)을 `CHROME_PATH`로 지정한다. 프로덕션 빌드를 임의 포트로 `next start`해 측정하고, 페이지당 모바일(기본 스로틀링)·데스크톱(`--preset=desktop`) 각 3회 중 **성능 점수 중앙값 실행**의 지표를 기록한다. 측정 스크립트·JSON 산출물은 스크래치 디렉터리에 두고 저장소에 남기지 않는다.
- **측정의 한계**: 로컬 PC에서 localhost로 측정하므로 네트워크 지연이 없고(스로틀링은 시뮬레이션) 실제 배포(Vercel CDN)와 수치가 다르다. 절대 점수보다 전후 비교를 기준으로 삼는다. CPU 경쟁을 피하려고 측정 중 빌드·다른 작업을 동시에 하지 않는다.
- **폰트**: 미사용 폰트 2개는 제거를 우선 검토한다(화면에 적용되지 않으므로 시각 변화 없음 — 전후 스크린샷·`getComputedStyle`로 확인). Noto Sans KR을 실제로 적용하는 것은 디자인 변경이므로 이 Task 범위 밖이며 사용자 판단 사항으로 기록한다.
- **`/projects` 렌더링**: 필터는 URL이 단일 진실 공급원이라 `searchParams`를 서버에서 읽는 구조를 유지한다. 정적 전환(클라이언트 필터링)은 기능·SEO 동작이 바뀌므로 하지 않는다. 데이터 캐시·TTFB가 적정하면 현 구조를 유지한다.
- **클라이언트 경계**: 서버로 되돌릴 수 있는 것만 되돌리고(`nav-link`는 활성 경로 때문에 클라이언트 유지 여부 검토), 필수(필터 바·테마 토글·이미지 오류 대체·`error.tsx`)는 유지한다. 번들 분석은 `@next/bundle-analyzer` 없이 빌드 로그 청크 크기와 `.next/static/chunks` 내용 검사로 한다.
- **의존성 제거 원칙**: 앱 코드 import가 없음을 Grep으로 확인한 것만 제거하고, `package.json`과 `package-lock.json`을 함께 갱신해 `check-all`·`build`로 확인한다. 의존성 추가는 하지 않는다.
- **변경마다 전/후 수치를 기록**하고, 효과가 없거나 악화되면 되돌린다.
- 범위 외: Vercel 배포 환경 실측(Task 023), `site-config.ts` 자리표시 값 교체(사용자 작업), 디자인 변경.

## 관련 파일

- [x] `src/app/layout.tsx` (폰트 로드, `Toaster` 렌더 점검)
- [x] `src/app/globals.css` (폰트 변수 참조 여부 확인, 필요 시)
- [x] `src/components/ui/sonner.tsx` (미사용 시 제거 후보)
- [x] `src/components/ui/*` 미사용 컴포넌트 (제거 후보, Grep으로 확인)
- [x] `package.json`, `package-lock.json` (미사용 의존성 제거 시)
- [x] `src/components/project/project-grid.tsx`, `project-card.tsx`, `featured-projects.tsx` (이미지 `priority`·`sizes` 확인)
- [x] `src/components/common/fallback-image.tsx`, `src/components/layout/nav-link.tsx` (클라이언트 범위 검토)
- [x] `next.config.ts` (이미지·헤더 설정 확인)

## 수락 기준

- [x] 최적화 전 기준선(홈·목록·상세 × 모바일·데스크톱 × 성능·접근성·권장사항·SEO, 핵심 지표)이 기록되어 있다
- [x] 빌드 로그 라우트 렌더링 방식을 평가하고(동적이어야 하는 이유·캐시·응답 시간), 불필요하게 동적인 라우트가 없다
- [x] LCP 이미지에만 `priority`, 나머지는 lazy이며 `sizes`가 적정하다(현재 실데이터에서의 LCP 요소 기록)
- [x] 폰트 사용 실태를 측정으로 판단하고 불필요한 폰트·weight 로드를 제거했다(디자인 변화 없음 확인)
- [x] `'use client'` 파일 전수 목록을 기록하고 서버로 되돌릴 수 있는 것은 되돌렸다
- [x] 미사용 shadcn 컴포넌트·의존성을 Grep으로 확인해 안전한 것만 제거하고 사유를 기록했다
- [x] 각 최적화의 전/후 수치가 기록되어 있다
- [x] Lighthouse 성능·접근성·SEO가 3페이지 모바일·데스크톱 모두 90점 이상(미달 시 원인과 이관 기록)
- [x] 콘솔 경고·에러 0건
- [x] 기능 회귀 없음(홈 → 목록 필터 → 상세 → 이전/다음, 다크모드 토글, 재검증 API 401, 404, 건너뛰기 링크·포커스 링)
- [x] `npm run check-all` 통과
- [x] `npm run build` 통과
- [x] 비공개 필드(`비고`·`소스 위치`·`문서 위치`·`09 문서`·`마지막 동기화`)가 HTML·RSC 페이로드에 노출되지 않음

## 구현 단계

- [x] 1. 프로덕션 빌드·`next start`로 Lighthouse 기준선 측정(3페이지 × 모바일/데스크톱 × 3회), `'use client'` 전수·청크 구성 조사
- [x] 2. 렌더링 방식·이미지·폰트·클라이언트 경계·의존성 점검 결과 정리
- [x] 3. 효과가 확인된 최적화 적용(폰트, 미사용 `Toaster`·shadcn·의존성 제거 등)
- [x] 4. `npm run check-all`, `npm run build` 실행
- [x] 5. Lighthouse 재측정(동일 방식) 및 전/후 표 작성
- [x] 6. Playwright MCP 테스트 수행 및 결과 기록
- [x] 7. ROADMAP Task 022 갱신

## 테스트 체크리스트 (Playwright MCP + Lighthouse)

> 프로덕션 빌드(`npm run start`, 임의 포트) 기준. 노션 실데이터는 수정하지 않는다.

**정상**

- [x] 홈·목록·상세 로드 시간·네트워크 요청 수·전송량 측정 기록
- [x] 상세·목록 이미지 lazy 로딩 확인 — 실데이터에 이미지가 없어 코드 확인으로 대체(요청 단위 미검증)
- [x] 기능 회귀 스모크: 홈 → 목록 필터 → 상세 → 이전/다음, 다크모드 토글
- [x] Task 021 접근성 요소 유지: 건너뛰기 링크, 포커스 링
- [x] Lighthouse 최종 점수(성능·접근성·권장사항·SEO), 최적화 전후 동일 방식

**오류**

- [x] 재검증 API 시크릿 없이 호출 → 401 (임시 64자 hex 시크릿 주입 기동)
- [x] 존재하지 않는 경로·프로젝트 id → 404

**경계**

- [x] 필터 쿼리가 붙은 `/projects?...`에서 응답 시간·동작 확인

**공통**

- [x] 콘솔 경고·에러 0건
- [x] 보안: 비공개 필드 문자열이 HTML·RSC 페이로드에 0건

## 기준선 측정 (최적화 전)

방법: `npx lighthouse@12`(일회성), `CHROME_PATH`=Playwright Chromium 1248, 프로덕션 빌드 `next start -p 3107`, 페이지당 모바일(기본 스로틀링)·데스크톱(`--preset=desktop`) 3회. 점수는 3회 중앙값, 지표는 성능 중앙값 실행. 상세는 `4286f6bf-…52c1`(본문 17블록) 기준. 단위: FCP·LCP·SI·TBT ms, 전송 크기 KB(Lighthouse 총 바이트).

| 페이지 | 기기     | 성능(3회)         | 접근성 | 권장사항 | SEO    | FCP  | LCP  | TBT | CLS | SI   | 전송 |
| ------ | -------- | ----------------- | ------ | -------- | ------ | ---- | ---- | --- | --- | ---- | ---- |
| 홈     | 모바일   | 89 (88/89/89)     | 100    | 100      | **92** | 1350 | 3605 | 105 | 0   | 1350 | 376  |
| 홈     | 데스크톱 | 100               | 100    | 100      | **92** | 320  | 714  | 0   | 0   | 320  | 377  |
| 목록   | 모바일   | **87** (88/87/86) | 100    | 100      | **91** | 1560 | 3841 | 102 | 0   | 1560 | 393  |
| 목록   | 데스크톱 | 100               | 100    | 100      | **91** | 361  | 764  | 0   | 0   | 411  | 408  |
| 상세   | 모바일   | 91 (91/91/90)     | 100    | 100      | 100    | 1352 | 3438 | 52  | 0   | 1352 | 388  |
| 상세   | 데스크톱 | 99 (100/99/99)    | 100    | 100      | 100    | 380  | 842  | 13  | 0   | 600  | 395  |

- 기준선 리소스(모바일, 홈): 요청 24건, JS 15건 181 kB, **CSS 2건 94 kB(폰트 @font-face 76 kB 포함)**, **폰트 2건 49 kB(화면에 쓰이지 않음)**.
- LCP 요소는 세 페이지 모두 **텍스트**(홈: 히어로 소개 문단, 목록: 안내 문단). 실데이터에 대표 이미지가 없어 이미지는 LCP 후보가 아니다.
- 90 미만: 모바일 성능(홈 89, 목록 87). SEO 실패 원인 2가지 — 홈 `link-text`("전체 보기"가 설명적이지 않은 링크 텍스트), 목록 `meta-description`(동적 라우트라 Next가 메타데이터를 `<body>` 뒤로 스트리밍해 `<head>`에 `description`이 없음; 응답 HTML에서 title·description이 약 34 kB 지점에 위치).

## 점검 결과 (렌더링·이미지·폰트·클라이언트·의존성)

**렌더링 방식 평가** — 변경 없음

- 홈 ○ 정적(ISR 300초, `x-nextjs-cache: HIT`, TTFB 약 4 ms), 상세 ● SSG 3건(HIT, 약 3 ms), sitemap/robots/OG 이미지 ○. 모두 의도대로이며 불필요하게 동적인 라우트는 없다.
- `/projects`만 ƒ 동적: `searchParams` 필터링이 서버에서 일어나고 URL이 단일 진실 공급원이라 필수. 노션 데이터는 `unstable_cache`(300초·태그)라 요청마다 호출하지 않으며 로컬 TTFB 약 19 ms. HTML은 `no-store`지만 `/_next/static/*`은 `immutable 1년`. 정적 전환(클라이언트 필터링)은 기능·SEO가 바뀌므로 하지 않았다. ISR 300초·태그 재검증은 건드리지 않았다.

**이미지** — 변경 없음(측정 불가)

- 카드 `sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw"` 적정, 상세 커버 `priority`, 본문 이미지는 lazy(기본). `ProjectGrid`는 `index < 3`에 `priority`: 데스크톱 한 줄(3열)에는 맞지만 모바일 1열·홈(히어로 아래)에서는 화면 밖 카드까지 우선 로딩될 수 있다. 현재 실데이터에 이미지가 없어 효과를 측정할 수 없으므로 변경하지 않고 이관한다.

**폰트** — 제거(디자인 변화 없음)

- `Noto_Sans_KR`(400/500/700)와 `Geist_Mono`는 `--font-noto-sans-kr`·`--font-geist-mono` 변수를 만들 뿐 `globals.css`의 `--font-sans`(`Libre Baskerville, serif`)·`--font-mono`(`IBM Plex Mono, monospace`)가 참조하지 않는다. 기준선 빌드에서 `getComputedStyle(body).fontFamily`는 `"Libre Baskerville", serif`, 로드된 웹폰트 0개, `<link rel=preload as=font>` 2건(미사용 49 kB 다운로드). 즉 **실제 본문 글꼴은 시스템 serif 대체 글꼴**이다.
- 빌드 CSS에 `@font-face` 372개가 들어 렌더 차단 CSS가 229 kB(gzip 76 kB)였다.
- 제거 후 전후 홈 스크린샷 비교: 링크 문구 변경 외 동일, 계산된 폰트 동일. Noto Sans KR을 **실제로 적용**하려면 별도 디자인 결정이 필요하다(알려진 한계·이관 참고).

**클라이언트 컴포넌트(`'use client'`) 전수** — 최적화 전 24개

- 필수 유지: `app/error.tsx`·`projects/error.tsx`·`projects/[id]/error.tsx`(에러 바운더리 규칙), `layout/error-state.tsx`(reset 버튼), `layout/nav-link.tsx`(`usePathname` 활성 표시, 헤더 전용 소형), `project/filter-bar.tsx`(필수), `common/fallback-image.tsx`(이미지 오류 대체), `providers/theme-provider.tsx`, `theme-toggle.tsx`.
- shadcn `ui` 클라이언트(radix): checkbox·dropdown-menu·label·select(실사용), avatar·calendar·dialog·form·popover·progress·separator·sheet·sonner·table·tooltip(**앱 코드에서 import 0건**, 아래 제거).
- 서버로 되돌릴 수 있는 앱 컴포넌트는 없었다(상호작용·브라우저 API·훅이 필요한 것만 클라이언트).

**번들 구성**(`.next/static/chunks` 청크 내용 검사, 빌드 로그 크기) — 공유 JS 청크: React DOM 59 kB·Next 라우터 24+17 kB·radix 계열 22+10 kB, **sonner+dropdown 18 kB**. `Toaster`는 어디서도 `toast()`를 호출하지 않는데 전 페이지에 렌더되었다.

**미사용 의존성 확인**(Grep으로 `src` 내 import 0건 확인): `react-day-picker`(calendar 전용), `react-hook-form`·`@hookform/resolvers`(form 전용), `sonner`(Toaster 전용), `@radix-ui/react-{avatar,dialog,navigation-menu,popover,progress,separator,tooltip}`(미사용 ui 전용). `zod`는 `src/lib`에서 사용하므로 유지. `date-fns`는 애초에 의존성이 아니었다.

**서드파티·CLS** — 외부 스크립트·폰트 CDN 없음, CLS는 전 측정에서 0.000. `prefers-reduced-motion`은 Task 021에서 대응 완료.

## 적용한 최적화와 전/후

| #   | 변경                                             | 효과(측정)                                                                                                                                                                                                            |
| --- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | 미사용 `next/font`(Noto Sans KR·Geist Mono) 제거 | 렌더 차단 CSS 94 → 17 kB, 폰트 요청 2건(49 kB) 제거, 요청 24 → 21건, 전송 376 → 239 kB(홈). 모바일 LCP 3605 → 2883, 성능 89 → 95 (#2~#4와 함께 측정)                                                                  |
| 2   | 미사용 `Toaster`(sonner) 제거 + 의존성 제거      | First Load JS 공유 264 → 177 kB(빌드 로그, #1과 함께), JS 181 → 173 kB                                                                                                                                                |
| 3   | 홈 링크 문구 "전체 보기" → "프로젝트 전체 보기"  | SEO `link-text` 통과, 홈 SEO 92 → 100                                                                                                                                                                                 |
| 4   | `htmlLimitedBots: /.*/`(next.config.ts)          | `/projects`의 title·description이 `<head>`(약 1.4 kB 지점)에 위치, SEO `meta-description` 통과, 목록 SEO 91 → 100. 정적 `metadata` 객체라 응답 지연 없음. 사용자 에이전트별 분기가 아니라 모든 클라이언트에 동일 적용 |
| 5   | 미사용 shadcn 12개·의존성 11개 제거              | 번들 JS 변화 없음(트리셰이킹으로 이미 제외), CSS 17 → 14.1 kB, 공유 JS 177 → 174 kB, lockfile 342행 감소(위생 목적)                                                                                                   |

단계별 중간 측정(#1~#4 적용 직후, 3회 중앙값): 홈 모바일 95, 목록 모바일 93, 상세 모바일 96, 데스크톱 전부 100, SEO 전부 100. (#1~#4는 한 번에 적용해 개별 기여는 분리하지 못했다. 폰트 CSS·폰트 파일 제거가 전송 감소의 대부분이다.)

## 최종 Lighthouse (최적화 후, 기준선과 동일 방식)

| 페이지 | 기기     | 성능(3회)     | 접근성 | 권장사항 | SEO | FCP | LCP  | TBT | CLS | SI  | 전송 |
| ------ | -------- | ------------- | ------ | -------- | --- | --- | ---- | --- | --- | --- | ---- |
| 홈     | 모바일   | 96 (97/94/96) | 100    | 100      | 100 | 901 | 2679 | 80  | 0   | 901 | 239  |
| 홈     | 데스크톱 | 100           | 100    | 100      | 100 | 240 | 561  | 0   | 0   | 287 | 239  |
| 목록   | 모바일   | 92 (93/92/91) | 100    | 100      | 100 | 960 | 3049 | 163 | 0   | 982 | 254  |
| 목록   | 데스크톱 | 100           | 100    | 100      | 100 | 300 | 750  | 0   | 0   | 398 | 268  |
| 상세   | 모바일   | 96 (96/96/96) | 100    | 100      | 100 | 960 | 2835 | 62  | 0   | 960 | 253  |
| 상세   | 데스크톱 | 100           | 100    | 100      | 100 | 300 | 653  | 0   | 0   | 381 | 257  |

리소스(모바일, 홈): 요청 21건, JS 15건 173 kB, CSS 1건 14 kB, 폰트 0건. 모든 페이지·기기에서 성능·접근성·SEO 90 이상.

## 테스트 결과

프로덕션 빌드(`next start -p 3107`)에서 Playwright MCP로 수행.

- 로드 시간·요청: 홈 load 50 ms/요청 20건, 목록 74 ms/22건, 상세 47 ms/20건, 필터 쿼리 56 ms/22건(로컬·캐시 포함 값; 정량 비교는 Lighthouse 표 기준). 폰트 요청 0건, 세 페이지 모두 `<head>`에 `meta description`, `h1` 1개.
- 스모크 통과: 첫 Tab → "본문 바로가기" 표시, Enter로 `main-content` 포커스 이동(Task 021 유지) / 홈 "프로젝트 전체 보기" → `/projects` / 키워드 `tarot` → URL `?q=tarot`, "조건에 맞는 프로젝트 1건" / 목록 → 상세 → 이전/다음(실록으로 이동) / 다크 토글 `class="dark"` 반영 후 라이트 복귀.
- 오류 시나리오: `POST /api/revalidate`(시크릿 없음) 401, `GET` 405, 존재하지 않는 경로 404, 존재하지 않는 프로젝트 id 404.
- 콘솔: 페이지 이동·상호작용 중 경고·에러 0건. 단, 위 401/405/404를 `fetch`로 일부러 호출한 4건만 "Failed to load resource"로 찍힌다(의도된 응답).
- 보안: 목록·홈 HTML에서 비공개 필드 문자열 0건. 상세 HTML의 `비고` 2건은 **공개 본문 표의 헤더 셀 텍스트**(`<th>비고`)로 비공개 속성이 아니다.
- 이미지 lazy: 실데이터에 이미지가 없어 요청 단위 확인은 못 했다(코드 확인: `priority`는 카드 `index < 3`·상세 커버만, 본문 이미지는 기본 lazy).
- 전후 스크린샷(`.playwright-mcp/before-home.png`·`after-home.png`, 커밋 제외): 링크 문구 외 동일.
- `npm run check-all` 통과, `npm run build` 통과.

## 알려진 한계·이관

- **로컬 측정**: localhost 프로덕션 서버에서 Lighthouse 시뮬레이션 스로틀링으로 측정했다. Vercel 배포 환경 수치는 Task 023 이후 재측정이 필요하다. 모바일 성능은 96/92/96으로 90을 넘지만 목록(92)은 TBT 163 ms·LCP 3.0 s로 여유가 작고 실행마다 91~93 편차가 있다(남은 원인: 모든 페이지 공유 JS 약 173 kB 중 React·Next 런타임, 목록의 필터 바(radix select·checkbox)).
- **폰트 결정 필요**: 의도로 보이는 Noto Sans KR/Geist Mono가 지금까지 화면에 적용되지 않았다(실제 글꼴은 `Libre Baskerville`이 로드되지 않아 시스템 serif 대체). 이 Task에서는 디자인이 바뀌지 않도록 **로드만 제거**했다. 적용하려면 `globals.css`의 `--font-sans`/`--font-mono`를 바꾸고, `weight`를 지정하지 않은 가변 폰트 + 필요한 subset만 로드하는 방식을 권장한다(weight 3종 개별 로드는 CSS가 76 kB였음).
- **이미지 `priority` 범위**: `ProjectGrid`의 `index < 3`은 모바일·홈에서 화면 밖 카드까지 우선 로딩할 수 있다. 이미지가 있는 실데이터가 생기면 LCP 요소를 다시 확인하고 조정한다.
- **미사용 shadcn 제거**: 필요해지면 `npx shadcn@latest add`로 다시 추가한다(`components.json` 유지).
- 테마 토글의 dropdown-menu(radix)는 모든 페이지 공유 JS에 포함된다. 지연 로딩은 첫 상호작용 지연·동작 변경이 있어 하지 않았다.

## 변경 사항 요약

- 수정: `src/app/layout.tsx`(`next/font` 2종·`Toaster` 제거, 폰트 변수 클래스 제거), `next.config.ts`(`htmlLimitedBots: /.*/`), `src/components/project/featured-projects.tsx`(링크 문구), `package.json`·`package-lock.json`(의존성 11개 제거: `react-day-picker`, `react-hook-form`, `@hookform/resolvers`, `sonner`, `@radix-ui/react-{avatar,dialog,navigation-menu,popover,progress,separator,tooltip}`).
- 삭제: `src/components/ui/{alert,avatar,calendar,dialog,form,navigation-menu,popover,progress,separator,sheet,sonner,table,tooltip}.tsx`.
- 신규: `tasks/022-performance.md`.
- 코드와 문서 충돌 기록: `CLAUDE.md`가 `React Hook Form + Zod`를 스택으로 적지만 폼 코드가 없어(`form.tsx`만 존재) 제거했다. 필요 시 재설치한다.
