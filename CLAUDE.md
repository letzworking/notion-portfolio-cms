# 🤖 Claude Code 개발 지침

**노션 기반 AI 프로젝트 포트폴리오 CMS** - 노션 포트폴리오 전용 데이터베이스('포트폴리오 프로젝트')를 CMS로 활용하여, 노션에서 편집한 AI 프로젝트가 웹 포트폴리오(목록·필터·상세)에 자동 반영되는 시스템

📋 상세 프로젝트 요구사항은 @/docs/PRD.md 참조

## 🛠️ 핵심 기술 스택

- **Framework**: Next.js 15.5.3 (App Router + Turbopack)
- **Runtime**: React 19.1.0 + TypeScript 5
- **Styling**: TailwindCSS v4 + shadcn/ui (new-york style)
- **Forms**: React Hook Form + Zod + Server Actions
- **UI Components**: Radix UI + Lucide Icons
- **External API**: @notionhq/client (Notion API SDK)
- **Development**: ESLint + Prettier + Husky + lint-staged
- **Test**: Vitest (단위) + Playwright (E2E, 노션은 로컬 스텁 서버) + GitHub Actions (CI)

## 📚 개발 가이드

- **📋 프로젝트 요구사항 (PRD)**: `@/docs/PRD.md` - AI 프로젝트 포트폴리오 CMS 상세 명세
- **📁 프로젝트 구조**: `@/docs/guides/project-structure.md`
- **🎨 스타일링 가이드**: `@/docs/guides/styling-guide.md`
- **🧩 컴포넌트 패턴**: `@/docs/guides/component-patterns.md`
- **⚡ Next.js 15.5.3 전문 가이드**: `@/docs/guides/nextjs-15.md`
- **📝 폼 처리 완전 가이드**: `@/docs/guides/forms-react-hook-form.md`

## ⚡ 자주 사용하는 명령어

```bash
# 개발
npm run dev         # 개발 서버 실행 (Turbopack)
npm run build       # 프로덕션 빌드
npm run check-all   # 타입 + 린트 + 포맷 검사 통합 실행 (권장)

# 테스트 (상세: README.md 「테스트」)
npm run test            # 단위 테스트 (Vitest)
npm run test:watch      # 단위 테스트 감시 모드
npm run test:coverage   # 단위 테스트 + 커버리지 임계값 (라인 90%·분기 80%)
npm run test:e2e:install # E2E용 Chromium 설치 (최초 1회)
npm run test:e2e        # E2E 전체 (시나리오별로 스텁 노션 + 빌드 + 앱 기동, 개발 서버는 먼저 끄기)
npm run test:build      # 스텁 노션으로 빌드하고 정적 생성된 상세 경로 확인

# UI 컴포넌트
npx shadcn@latest add button    # 새 컴포넌트 추가
```

## ✅ 작업 완료 체크리스트

```bash
npm run check-all   # 모든 검사 통과 확인
npm run test        # 단위 테스트 통과 확인
npm run build       # 빌드 성공 확인
npm run test:e2e    # 사용자 플로우·보안·라우팅·캐시에 영향이 있는 변경이면 E2E도 통과 확인
```

- 새 로직에는 **자동화 테스트를 같은 변경에 함께 추가**한다 (순수 함수·API 로직은 `tests/unit`, 사용자 플로우·보안 회귀는 `tests/e2e`). 정상·오류·경계·보안 케이스를 포함한다
- 자동화하기 어려운 항목(시각 품질, 실제 노션·프로덕션 연동)만 Playwright MCP **탐색 검증**으로 보완하고, 무엇을 왜 탐색 검증으로 했는지 작업 파일에 적는다
- PR의 CI(`check-all`·`test`·`build`·`e2e`)가 녹색이어야 완료로 본다
- 실제 노션 토큰·DB ID는 테스트 픽스처·CI에 넣지 않는다 (E2E는 가짜 값과 스텁 서버만 사용)

💡 **상세 규칙은 위 개발 가이드 문서들을 참조하세요**
