# 노션 기반 AI 프로젝트 포트폴리오 CMS

노션 '개발 프로젝트' 데이터베이스를 CMS로 활용하여, 노션에서 편집한 AI 프로젝트가 웹 포트폴리오(목록·필터·상세)에 자동 반영되는 시스템입니다.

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
| `NOTION_DATABASE_ID`   | '개발 프로젝트' DB ID             |
| `NEXT_PUBLIC_BASE_URL` | 사이트 URL (OG·sitemap 생성)      |
| `REVALIDATE_SECRET`    | 온디맨드 재검증 API 보호 토큰     |

## 📋 개발 상태

- ✅ Phase 1 일부: 기존 견적서 코드 정리, `Project` 타입·서비스 변환
- 🔄 Phase 1~2: 캐시/서비스 구현 마무리, 목록·필터·홈 UI
- ⏳ Phase 3~4: 상세 페이지·블록 렌더러, SEO·접근성·재검증 API·배포

## 📖 문서

- [PRD 문서](./docs/PRD.md) - 상세 요구사항
- [개발 로드맵](./docs/ROADMAP.md) - 개발 계획
- [이전 견적서 시스템 문서](./docs/prd-archive/) - 보관용
- [개발 가이드](./CLAUDE.md) - 개발 지침
