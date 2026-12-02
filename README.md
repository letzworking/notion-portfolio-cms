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

# 프로덕션 빌드
npm run build
```

### 환경 변수

| 변수                   | 용도                              |
| ---------------------- | --------------------------------- |
| `NOTION_API_KEY`       | 노션 Integration 토큰 (서버 전용) |
| `NOTION_DATABASE_ID`   | '포트폴리오 프로젝트' DB ID       |
| `NEXT_PUBLIC_BASE_URL` | 사이트 URL (OG·sitemap 생성)      |
| `REVALIDATE_SECRET`    | 온디맨드 재검증 API 보호 토큰     |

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
- 노션 버튼 자동화 연동: 노션 자동화의 "웹훅 보내기"가 **커스텀 헤더를 지원하는지는 소유자가 노션 화면에서 직접 확인**해야 합니다. 지원하면 위 헤더와 본문으로 설정하고, 지원하지 않으면 시크릿 전달 방식을 다시 정해야 합니다. 이 저장소는 웹훅 연동을 구현하지 않습니다.

## 📋 개발 상태

- ✅ Phase 1 일부: 기존 견적서 코드 정리, `Project` 타입·서비스 변환
- 🔄 Phase 1~2: 캐시/서비스 구현 마무리, 목록·필터·홈 UI
- ⏳ Phase 3~4: 상세 페이지·블록 렌더러, SEO·접근성·재검증 API·배포

## 📖 문서

- [PRD 문서](./docs/PRD.md) - 상세 요구사항
- [개발 로드맵](./docs/ROADMAP.md) - 개발 계획
- [개발 가이드](./CLAUDE.md) - 개발 지침
