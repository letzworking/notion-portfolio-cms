# Task 020: SEO 및 OG 메타 구현 (F013)

> 기준: `docs/ROADMAP.md` Phase 5 / 예상 1일 / 관련 기능: F013, F011 / 상태: 대기
> 선행: Task 003(sitemap·robots 골격), Task 014(상세 실데이터), Task 017(재검증 API). 참고 예시: `tasks/014-detail-body-real-data.md`, `tasks/017-revalidate-api.md`

## 개요

루트 메타데이터를 정리하고, 상세 페이지에 프로젝트별 `generateMetadata`를 추가하며, `sitemap.ts`·`robots.ts`를 구현하고 기본 OG 이미지를 만든다. 링크 공유(OG)·검색 노출(sitemap/robots)에서 **공개 프로젝트만**, **공개 허용 필드만** 사용한다.

## 현재 상태 (코드 확인)

- `src/app/layout.tsx`: `title`(기본값+템플릿 `%s | AI 프로젝트 포트폴리오`)·`description`·`metadataBase`(`NEXT_PUBLIC_BASE_URL` 직접 참조)는 이미 있음. `openGraph`·`twitter`·`alternates`·`locale` 없음.
- `src/app/sitemap.ts`: 빈 배열. `src/app/robots.ts`: `allow: '/'`만 있음 (`/api/` 차단·sitemap 없음).
- 빌드 결과에서 `/sitemap.xml`은 `○ (Static)`이고 재검증 주기가 없음 → 공개 프로젝트가 바뀌어도 갱신되지 않는다.
- 소유자 프로필(`site-config.ts`)은 자리표시 값(홍길동 등)이며 Task 023 전에 교체 예정 → **OG 이미지·메타에 소유자 이름을 쓰지 않고 `siteName`만 쓴다.**

## 설계 메모 (구현 전 확인)

- **기준 URL 헬퍼**: `src/lib/site-url.ts`에 `getBaseUrl()`을 두고 layout·sitemap·robots가 공유한다. `NEXT_PUBLIC_BASE_URL` → (없으면) `VERCEL_URL`(https 부여) → `http://localhost:3000` 순. **`@/lib/env`를 import하지 않는다**: `env.ts`는 노션 키가 없으면 파싱에서 던지므로, 루트 레이아웃이 노션 키에 의존하게 되어 404 등 정적 페이지까지 깨질 수 있다. `process.env`를 직접 읽는다.
- **상세 description 규칙**: `summary` → (비었으면) `highlight` → (그것도 없으면) 사이트 기본 설명 순. 공백 정리 후 약 150자로 줄이고(글자 단위, 이모지 깨짐 방지), 줄임 시 `…`을 붙인다. 순수 함수(`buildDescription`)로 분리해 단독 검증한다.
- **대표 이미지의 OG 사용 (ROADMAP: "대표 이미지 또는 기본 OG 이미지")**: 노션 `file` 타입 URL은 약 1시간 만료되어 SNS 크롤러가 캐시한 뒤 깨진다. **만료되지 않는 외부 URL만** OG 이미지로 쓰고, 노션 서명 URL이면 기본 OG 이미지로 대체한다. 판별은 `src/lib/image-hosts.ts`의 호스트 목록을 활용하되, 노션 파일 호스트를 구분하는 함수를 추가한다.
- **기본 OG 이미지 (`opengraph-image.tsx`, `ImageResponse`)**: 1200×630 PNG, 사이트 이름·한 줄 설명. **한글 폰트 주의** — `ImageResponse` 기본 폰트에는 한글 글리프가 없어 두부 문자(□)로 나온다. 구현 전 방식을 정한다. 기본안은 빌드 시 Google Fonts(Noto Sans KR, 사용 글자만 `text=` 서브셋)를 받아 `fonts`에 전달하는 것이며, 네트워크 실패 시 영문 문구로 대체하고 빌드는 깨지 않는다. 대안은 폰트 파일을 저장소에 포함하는 방식(용량 부담)이다.
- **상세 OG 타입**: `openGraph.type = 'article'`, `modifiedTime = updatedAt`. 목록·홈은 `website`. `twitter.card = 'summary_large_image'`, `locale = 'ko_KR'`.
- **canonical**: 홈 `/`, 목록 `/projects`(필터 쿼리가 붙어도 canonical은 `/projects`로 고정해 중복 색인 방지), 상세 `/projects/{id}`.
- **존재하지 않는 id의 `generateMetadata`**: 프로젝트가 없으면 `{ title: '프로젝트를 찾을 수 없습니다', robots: { index: false } }`를 반환한다(페이지 본문은 기존대로 `notFound()` 404). 비공개 프로젝트의 제목·요약이 메타로 새지 않아야 한다.
- **sitemap**: 홈·`/projects`·공개 상세(`lastModified = updatedAt`). `export const revalidate = 300`(정적 리터럴, `REVALIDATE_SECONDS`와 함께 수정). 노션 조회 실패 시 정적 두 URL만 반환하고 빌드·응답이 깨지지 않게 `try/catch`. 재검증 API(`tag: projects`)로도 갱신되는지 확인한다.
- **robots**: `/api/` 차단 + `sitemap: {baseUrl}/sitemap.xml` + `host`. **Vercel 프리뷰(`VERCEL_ENV === 'preview'`)는 전체 차단**(프리뷰 URL 색인 방지). 로컬 프로덕션 빌드·production은 허용.
- **개인정보**: 메타·sitemap·OG에는 공개 허용 필드(제목·요약·핵심 성과·상태·수정일)만 사용한다. 비공개 행의 제목·id가 어디에도 없어야 한다.
- 범위 외: JSON-LD 구조화 데이터, 다국어 `hreflang`, 프로젝트별 동적 OG 이미지(제목 렌더링), 검색 엔진 사이트 등록.

## 관련 파일

- [ ] `src/lib/site-url.ts` (신규: `getBaseUrl()`)
- [ ] `src/lib/utils/seo.ts` (신규: `buildDescription`, 노션 서명 URL 판별 포함 OG 이미지 선택 순수 함수)
- [ ] `src/lib/image-hosts.ts` (노션 파일 호스트 판별 함수 추가)
- [ ] `src/app/layout.tsx` (`openGraph`·`twitter`·`alternates`·`locale` 추가, `metadataBase`를 `getBaseUrl()`로)
- [ ] `src/app/page.tsx`, `src/app/projects/(list)/page.tsx` (페이지별 `metadata`: 제목·설명·canonical)
- [ ] `src/app/projects/[id]/page.tsx` (`generateMetadata`)
- [ ] `src/app/opengraph-image.tsx` (신규: 기본 OG 이미지) 및 필요 시 `src/app/twitter-image.tsx`
- [ ] `src/app/sitemap.ts`, `src/app/robots.ts` (구현)

## 수락 기준

- [ ] 홈·목록·상세·404 각각 `<title>`·`meta[name=description]`·`og:title/description/type/url/image/locale/site_name`·`twitter:card`·`link[rel=canonical]`가 규칙대로 출력된다
- [ ] 상세 메타가 프로젝트 제목·요약을 반영하고, 요약이 비면 핵심 성과 → 사이트 기본 설명으로 대체된다
- [ ] OG 이미지는 안정적인 외부 URL이면 대표 이미지, 노션 서명 URL이거나 없으면 기본 OG 이미지다
- [ ] 기본 OG 이미지가 1200×630 PNG로 응답하고 한글이 깨지지 않는다
- [ ] `/sitemap.xml`에 홈·목록·공개 프로젝트 상세만 들어 있고 비공개 행 id는 없다 (`lastModified` = 각 프로젝트 `updatedAt`)
- [ ] `/robots.txt`가 `/api/`를 차단하고 sitemap 경로를 안내한다
- [ ] 노션 조회 실패 시에도 sitemap이 정적 URL로 응답하고 빌드가 깨지지 않는다
- [ ] 재검증 API로 공개 변경 후 sitemap이 갱신된다
- [ ] 존재하지 않는·비공개 id의 메타에 프로젝트 정보가 없고 `noindex`다
- [ ] `npm run check-all` 통과
- [ ] `npm run build` 통과
- [ ] 비공개 필드·비공개 행 제목/id가 HTML·RSC·sitemap·OG 이미지에 노출되지 않음

## 구현 단계

- [ ] 1. OG 이미지 한글 폰트 방식 확정 (설계 메모 기본안으로 시도, 불가 시 대안 선택 후 기록)
- [ ] 2. `getBaseUrl()`·`seo.ts` 순수 함수 구현, 단독 검증 (설명 줄임·이모지 경계·빈 요약 대체·서명 URL 판별·기준 URL 우선순위)
- [ ] 3. 루트 메타데이터 보강, 홈·목록 페이지 메타 추가
- [ ] 4. 상세 `generateMetadata` (존재하지 않는 id 처리 포함)
- [ ] 5. `opengraph-image.tsx` 구현, 크기·한글·다크/라이트 무관한 고정 디자인 확인
- [ ] 6. `sitemap.ts`(재검증 주기·실패 폴백)·`robots.ts` 구현
- [ ] 7. `check-all`·`build` 실행, 빌드 로그에서 sitemap 재검증 주기와 OG 이미지 라우트 확인
- [ ] 8. Playwright MCP 테스트 수행 및 결과 기록

## 테스트 체크리스트 (Playwright MCP)

> 프로덕션 빌드 기준. 공개 대상은 해봄 AI·daily-tarot·실록 3건, 비공개 경계 행은 사초·robocopy-backup-ui. 로컬 기준 URL은 `http://localhost:3000`이므로 절대 URL 검증은 이 값 기준이다(프로덕션 도메인 검증은 Task 023).

**정상**

- [ ] 홈·`/projects`·각 상세에서 `browser_evaluate`로 `document.title`, `meta[name=description]`, `og:*`, `twitter:*`, `link[rel=canonical]` 값을 읽어 규칙과 대조 (상세 제목은 `{프로젝트명} | AI 프로젝트 포트폴리오`)
- [ ] `/projects?status=완료&lang=Python&q=abc`의 canonical이 `/projects`
- [ ] 상세 `og:type=article`, `article:modified_time`이 프로젝트 `updatedAt`과 일치
- [ ] `/opengraph-image` 응답이 `image/png`이고 1200×630 (이미지 로드 후 `naturalWidth/Height`), 스크린샷으로 한글 렌더링 육안 확인
- [ ] `/sitemap.xml`이 홈·`/projects`·공개 상세 3건(총 5개 URL)을 포함하고 `lastModified`가 각 `updatedAt`과 일치
- [ ] `/robots.txt`: `Disallow: /api/`, `Sitemap: .../sitemap.xml`
- [ ] 재검증 API(`tag: projects`, 테스트 전용 임시 시크릿)로 변경 후 sitemap·상세 메타가 갱신됨 (노션 변경은 사용자 승인 범위 안에서만, 원복 확인)

**오류**

- [ ] 존재하지 않는 id·비공개 행 id·잘못된 형식 id: HTTP 404, 메타에 프로젝트 정보 없음, `robots` 메타 `noindex`
- [ ] 노션 조회 실패(임시로 잘못된 키로 기동, 캐시 없음) 시 `/sitemap.xml`이 홈·`/projects`만 반환하고 오류 문구·스택 없음
- [ ] OG 이미지 한글 폰트 다운로드 실패 상황(네트워크 차단 모의)에서도 빌드·응답이 깨지지 않고 대체 문구로 응답

**경계**

- [ ] 요약이 빈 프로젝트의 description 대체 (순수 함수 단독 검증 + 실데이터에 없으면 가짜 입력)
- [ ] 매우 긴 요약(>150자)·이모지로 끝나는 요약이 깨지지 않고 줄어든다
- [ ] 대표 이미지가 노션 서명 URL이면 `og:image`가 기본 OG 이미지, 외부 안정 URL이면 그 URL (순수 함수 + 실데이터)
- [ ] `og:image` 등 모든 URL이 절대 URL이다 (`metadataBase` 적용)
- [ ] `VERCEL_ENV=preview`로 기동했을 때 `/robots.txt`가 전체 차단

**보안**

- [ ] 모든 페이지 HTML·RSC, `sitemap.xml`, `robots.txt`, OG 이미지 응답에서 비공개 행 제목·id, API 키·DB ID·시크릿, 로컬 경로 0건
- [ ] 메타·sitemap에 소유자 자리표시 이름(홍길동 등) 미포함

**공통**

- [ ] 콘솔 에러 0건

## 테스트 결과

(테스트 수행 후 시나리오별 통과/실패, 재테스트 내역을 기록)

## 변경 사항 요약

(완료 후 작성: 추가·수정한 파일과 주요 결정)
