# Task 002: Project 타입·노션 속성 상수·서비스 골격 변환

> 기준: `docs/ROADMAP.md` Phase 1 / 예상 0.5~1일 / 관련 기능: F001, F010, F011 / 상태: 완료
> 골격 Task 예외 적용: `check-all`·`build` 통과로 판정, 실제 노션 응답 기반 정상/오류/경계 검증은 Task 010에서 수행

## 개요

노션 '개발 프로젝트' DB를 화이트리스트 방식으로 변환하는 `Project` 타입, 속성명 상수, 서비스·파서 골격을 만든다. 구현은 커밋 `13d5913`(견적서 모델 → 프로젝트 모델 변환)에서 이미 반영되어 있어, 이 작업 파일은 사후 검증 결과를 기록한다.

## 관련 파일

- [x] `src/types/project.ts`: `Project`, `ProjectStatus`
- [x] `src/lib/constants.ts`: `NOTION_PROPS`(12개, 비공개 5개 미포함), `PORTFOLIO_CATEGORY`, `PROJECT_STATUSES`, `REVALIDATE_SECONDS`, `CACHE_TAGS`, `ERROR_MESSAGES`
- [x] `src/lib/services/project.service.ts`: `getProjects`/`getProjectById`/`getFeaturedProjects`
- [x] `src/lib/utils/notion-parser.ts`: `isPublishedProject`, `transformNotionToProject`
- [x] 재사용 모듈: `src/lib/{notion,cache,logger,env,rate-limit}.ts`

## 수락 기준

- [x] `Project`·`ProjectStatus` 타입이 PRD 초안 기준으로 정의됨
- [x] `NOTION_PROPS`에 공개 허용 필드만 정의됨 (`비고`·`소스 위치`·`문서 위치`·`09 문서`·`마지막 동기화` 없음)
- [x] 서비스가 `dataSources.query`로 `카테고리 contains AI` AND `공개 = true` 이중 필터와 100건 단위 페이지네이션을 수행하고 `createCachedFetcher`/`withDedup`로 감쌈
- [x] 파서가 `isPublishedProject`로 조건을 한 번 더 검증하고 명시적 매핑만 수행
- [x] `npm run check-all` 통과
- [x] `npm run build` 통과

## 구현 단계

- [x] 1. `Project`·`ProjectStatus` 타입 정의
- [x] 2. `NOTION_PROPS` 등 상수 정의
- [x] 3. `project.service.ts` 골격 (쿼리 + 이중 필터 + 페이지네이션 + 캐시 래퍼)
- [x] 4. `notion-parser.ts` 변환 골격
- [x] 5. `check-all`·`build` 통과 확인 (2026-11-30 재검증)

## 테스트 체크리스트

골격 Task 예외로 Playwright MCP 테스트는 없음. 실데이터 정상/오류/경계/보안 검증은 Task 010에서 수행.

- [x] `NOTION_PROPS`에 비공개 5개 필드 없음 (코드 확인)
- [x] `npm run check-all` 통과
- [x] `npm run build` 통과

## 테스트 결과 (2026-11-30 재검증)

- `npm run check-all`: 통과
- `npm run build`: 통과
- 코드 확인: `Project` 필드는 `id`·`title`·`summary`·`languages`·`techStack`·`status`·`coverImageUrl?`·`links`·`highlight?`·`featured`·`updatedAt`만 포함하며, 노션 원본 객체는 노출하지 않음

## 발견 사항 (후속 Task에서 처리, 이번 Task에서는 코드 수정 안 함)

- Task 010: `transformNotionToProject`에 Zod 스키마 파싱이 아직 없음. 필수 필드 누락 시 건너뛰기, `링크` 다중 값(현재 1개, 라벨 고정 `GitHub / Demo`), 만료형 `대표 이미지` URL 규칙을 정의해야 함
- Task 010: `isPublishedProject`가 `'AI'`를 직접 비교하고 있어 `PORTFOLIO_CATEGORY` 상수로 교체 필요
- Task 011: 서비스가 캐시 키에 `['projects']` 문자열을 직접 쓰고 있어 `CACHE_TAGS.PROJECTS`로 정리하고 `project:{id}` 태그를 추가해야 함
- Task 011: 현재 `createCachedFetcher`의 stale 유지·동시성 제한 동작은 미검증
- `getProjectById`는 목록 전체를 조회한 뒤 찾는 방식이라 목록이 커지면 비효율적. 캐시 공유로 MVP 규모에서는 허용, Task 014·018에서 재검토

## 변경 사항 요약

- 코드 변경 없음(사후 검증). 타입·서비스 골격은 커밋 `13d5913` 등에서 확인할 수 있다.
