# Task 024: Vitest 환경 구성 및 가공 노션 픽스처 정비

> 기준: `docs/ROADMAP.md` Phase 6 / 예상 0.5~1일 / 관련 기능: F001, F011 (테스트 기반) / 상태: ✅ 완료
> 선행: 없음. 후속: Task 025·026(단위 테스트), Task 027(E2E 스텁이 같은 픽스처를 사용). 완료 판정: 전환 기간 예외(`check-all`·`build` + 이 시점까지의 자동화 테스트).

## 개요

단위 테스트 러너(Vitest)와 공용 테스트 기반을 만든다. 노션·Next 런타임 없이 순수 함수를 검증하도록 테스트용 환경변수와 `next/cache` 더블을 주입하고, 실제 응답 구조를 따르는 **가공된** 노션 픽스처를 만든다. 이 픽스처는 Task 025·026의 단위 테스트와 Task 027의 E2E 스텁 서버가 함께 쓴다. 리포트 폴더가 lint·포맷 검사를 깨뜨리지 않도록 설정도 함께 정리한다.

## 결정 기록

- **오픈 이슈 6 (2026-12-04, 사용자 결정): 기본안 채택** — `tests/unit`·`tests/e2e`·`tests/fixtures` 분리, 순수 함수만 단위 테스트(컴포넌트 테스트는 범위 외).
- **테스트 안 import 별칭: `@tests/*` 추가** — 프로젝트 규칙(`../` 상대 경로 금지)을 지키면서 `tests/` 안 파일을 가리키려면 별칭이 필요하다. `tsconfig.json`의 `paths`에 `@tests/*` → `./tests/*`를 추가했다 (픽스처 `index.ts` 내부의 `./pages/*.json`처럼 같은 폴더 하위 `./` import는 허용).
- **`vite-tsconfig-paths` 플러그인 미사용** — 설치 후 실행하니 Vite가 `resolve.tsconfigPaths: true`로 tsconfig 경로를 기본 지원한다는 안내가 나와, 의존성을 하나 줄이려고 제거했다.
- **설정 파일은 `vitest.config.mts`** — 패키지가 CommonJS라 `.ts`로 두면 ESM 구문 경고가 나서 `.mts`로 했다 (`tsconfig.json` include에 `**/*.mts` 추가).
- **`@types/node` ^20 → ^22** — 설치한 `vitest@5.1.2`의 선택적 peer가 `@types/node ^22 || >=24`라 `npm install`이 ERESOLVE로 실패했다. CI 기본안(Node 22 LTS, 오픈 이슈 8)과도 맞는다.
- **픽스처는 JSON + 정적 import** — E2E 스텁 서버(Task 027)가 그대로 응답으로 쓸 수 있고, Playwright의 CJS 변환에서 `import.meta.url`로 파일을 읽을 때의 문제를 피한다.
- **tests/ 규칙 표 반영은 Task 030으로 미룸** — `shrimp-rules.md` 디렉토리 표에 `tests/`가 없지만, 로드맵 방침대로 규칙 문서 갱신은 Task 030에서 한 번에 한다.

## 관련 파일

- [x] `package.json` (`vitest`·`@vitest/coverage-v8` 추가, `@types/node` ^22, 스크립트 `test`·`test:watch`·`test:coverage`)
- [x] `vitest.config.mts` (environment node, `tests/unit/**/*.test.ts`, setup, v8 커버리지 include)
- [x] `tsconfig.json` (`@tests/*` 별칭, include에 `**/*.mts`)
- [x] `tests/setup.ts` (테스트용 env 주입, `next/cache` 더블)
- [x] `tests/fixtures/notion/index.ts` (로더·상수), `pages/*.json` 11개, `blocks/children-by-parent.json`
- [x] `tests/unit/fixtures.test.ts`, `tests/unit/test-environment.test.ts`
- [x] `eslint.config.mjs`, `.prettierignore`, `.gitignore` (`coverage`·`playwright-report`·`test-results`)
- [x] 참고: `src/lib/env.ts`(import 시점 즉시 parse, 스키마 미export), `src/lib/constants.ts`(`NOTION_PROPS`), `src/lib/utils/notion-parser.ts`, `notion-block-parser.ts`

## 수락 기준

- [x] `npm run test`가 통과하고 `@/`·`@tests/` 별칭이 동작한다
- [x] 실패하는 단언이 있으면 종료 코드 1이다
- [x] `npm run test:coverage`가 리포트를 생성한다
- [x] 픽스처 전체에 비공개 속성명·토큰 패턴·드라이브 경로가 0건이다 (의도적 주입 픽스처만 명시 예외)
- [x] `coverage/`가 있는 상태에서도 `npm run check-all`이 통과한다
- [x] `npm run build` 통과
- [x] 실제 토큰·page id·로컬 경로가 픽스처·설정에 들어가지 않았다

## 구현 단계

- [x] 1. `npm install -D @types/node@^22 vitest @vitest/coverage-v8`, 스크립트 3종 추가
- [x] 2. `vitest.config.mts`, `tests/setup.ts` 작성 (env 주입은 `.env.local`에 좌우되지 않도록 항상 덮어씀)
- [x] 3. 픽스처 생성: 페이지 11개, 본문 블록 맵 (일회성 생성 스크립트로 만들어 JSON만 커밋)
- [x] 4. 로더 `tests/fixtures/notion/index.ts` (`loadNotionPage`·`loadAllNotionPages`·`loadBlockChildren` 등, 복제본 반환)
- [x] 5. 단위 테스트 2개 작성 (환경·더블, 픽스처 무결성·안전성)
- [x] 6. 리포트 폴더 설정 (eslint ignores, `.prettierignore`, `.gitignore`)
- [x] 7. 수락 기준 검증과 오염 시험, 결과 기록

## 픽스처 구성

페이지 id는 모두 가짜(`aaaaaaaa-0000-4000-8000-…`), 외부 주소는 `example.com` 계열이다.

| 이름                     | 성격                                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------------------- |
| `published-featured`     | 공개 대상 1: 대표, 완료, 언어 2개, 기술 스택 3개, **external** 이미지, GitHub 링크, 핵심 성과           |
| `published-file-image`   | 공개 대상 2: 운영중, **file**(만료형) 이미지, 데모 링크, 최근 수정일 비어 있음(`last_edited_time` 대체) |
| `published-no-cover`     | 공개 대상 3: 이미지·링크·**빈 개발언어**·빈 기술 스택                                                   |
| `unpublished-ai`         | 카테고리 AI + 공개 해제                                                                                 |
| `published-not-ai`       | 공개 + 카테고리 `기타`                                                                                  |
| `invalid-missing-title`  | 필수 필드 누락(프로젝트명 비어 있음) → 변환 시 건너뜀                                                   |
| `invalid-missing-status` | 필수 필드 누락(진행 상태 없음) → 변환 시 건너뜀                                                         |
| `unknown-status`         | 알 수 없는 진행 상태(`보관`) → `검토중`으로 유지 + 경고                                                 |
| `unsafe-link-and-image`  | `javascript:` 링크·이미지 주소 → 무시 + 경고                                                            |
| `cover-fallback`         | `대표 이미지` 속성이 비고 페이지 커버만 있음 → 커버로 대체                                              |
| `private-props-injected` | **의도적 예외**: 비공개 속성 5종(`PRIVATE-SENTINEL` 표식 값)이 섞인 페이지                              |

본문(`blocks/children-by-parent.json`, 부모 id → 자식 블록 목록):

- `published-featured` 본문: 제목 1~3, 문단(굵게·기울임·코드·링크·`javascript:` 링크·`mailto`), 글머리 목록 **3단계 중첩**, 번호 목록, 할 일, 코드, 이미지(external 캡션 / file / `javascript:` 주소), 인용, 콜아웃, 구분선, 표(행 2개), **미지원 블록(`bookmark`)**
- `published-file-image`: 본문 없음(빈 배열), `published-no-cover`: 미지원 블록만(`bookmark`·`embed`)

> **참고**: 로드맵에는 "링크 다중"이 있으나 `링크`는 노션 `url` 속성(값 1개)이라 변환기가 최대 1개만 만든다(`readLinks`). 그래서 링크는 0개/1개/위험 주소로 나눠 담았다.

## 테스트 체크리스트 (자동화: Vitest)

- [x] 정상: 샘플 테스트가 `npm run test`로 통과하고 `@/`(변환기 import)·`@tests/`(픽스처 import) 별칭이 동작한다
- [x] 정상: 공개 대상 3건이 `isPublishedProject` 통과 + `transformNotionToProject` 성공, 본문 픽스처에 지원 블록 종류·3단계 중첩이 모두 있다
- [x] 정상: `npm run test:coverage`가 `coverage/`에 HTML 리포트를 만든다
- [x] 오류: 실패하는 단언을 넣으면 종료 코드 1
- [x] 오류: 필수 환경변수(`NOTION_API_KEY`)를 비우면 `env.ts` import가 변수명이 담긴 오류로 실패한다
- [x] 경계: 픽스처 JSON 전체(`pages`·`blocks`)에 비공개 속성명 5종·표식·`secret_`/`ntn_` 토큰·드라이브/로컬 경로가 0건 (주입 픽스처는 비공개 속성명·표식만 예외로 하고 그 안에 실제로 들어 있는지도 확인)
- [x] 경계: 픽스처 반환값이 복제본이라 수정해도 다른 로드에 영향이 없다, 없는 부모 id의 자식 블록은 빈 배열, 페이지 id가 모두 고유한 가짜 값
- [x] 보안(검사 자체의 유효성): 픽스처를 일부러 오염시켜 검사가 실제로 실패하는지 확인
- [x] `next/cache` 더블: `unstable_cache`가 원본 함수를 그대로 호출하고 `revalidateTag`는 스파이로 기록된다

Playwright MCP 탐색 검증: 해당 없음 (화면·라우트 변경 없는 테스트 인프라 Task).

## 테스트 결과

실행일 2026-12-04, Vitest 5.1.2, Node v24.22.3.

- `npm run test`: **2개 파일 14개 테스트 통과**
- 실패 단언 종료 코드: **1** (임시 테스트 파일로 확인 후 삭제)
- `npm run test:coverage`: 리포트 생성 확인 (`coverage/index.html`). 현재 요약은 라인 14.42%·분기 15.26% — 순수 함수 테스트가 아직 없어서이며, **임계값(라인 90%·분기 80%)은 Task 026에서 설정**한다
- 오염 시험(복원 후 14개 통과 재확인):
  - 비공개 속성명(`비고`) + 토큰 형태(`secret_abcdefghijklmnop`)를 주입 → 안전성 테스트 2개 실패(비공개 속성명, 토큰 패턴)
  - `D:\work` 주입 → 로컬 경로 테스트 실패, `/Users/someone/x` 주입 → 로컬 경로 테스트 실패
- `npm run check-all`(coverage 폴더가 있는 상태): 통과
- `npm run build`: 통과 (공유 JS 175 kB, v1 Task 022의 174 kB와 같은 수준)

### 발견·수정한 문제

1. **`npm install` ERESOLVE**: `vitest@5.1.2`의 선택적 peer `@types/node ^22 || >=24`와 기존 `^20` 충돌 → `@types/node`를 `^22`로 올림. `tsc`·`build` 영향 없음.
2. **`tsc` 오류 `NODE_ENV` 읽기 전용**: `tests/setup.ts`가 `process.env.NODE_ENV`를 대입하던 줄 때문. Vitest가 이미 `test`로 설정하므로 줄을 삭제하고, `test-environment.test.ts`가 `env.NODE_ENV === 'test'`를 확인한다.
3. **오염 시험의 첫 시도가 무효**: 셸이 `node -e` 안의 역슬래시를 지워(`D:\work` → `D:work`) 경로 검사가 통과한 것처럼 보였다. 검사가 틀린 것이 아니라 시험 방법의 문제여서, 스크립트 파일로 바꿔 다시 확인했다.
4. **Vite 경고 2건**(`vite-tsconfig-paths` 불필요, 설정 파일 ESM 경고) → 위 결정 기록대로 플러그인 제거와 `.mts` 전환.

## 변경 사항 요약

- **추가**: `vitest.config.mts`, `tests/setup.ts`, `tests/fixtures/notion/`(`index.ts`, `pages/*.json` 11개, `blocks/children-by-parent.json`), `tests/unit/fixtures.test.ts`, `tests/unit/test-environment.test.ts`, 이 작업 파일
- **수정**: `package.json`(의존성·스크립트), `package-lock.json`, `tsconfig.json`(`@tests/*`, `**/*.mts`), `eslint.config.mjs`·`.prettierignore`·`.gitignore`(리포트 폴더)
- **소스 코드(`src/`) 변경 없음**
- 후속 Task에서 쓸 공용 상수: `PRIVATE_PROPERTY_NAMES`, `PRIVATE_SENTINEL`, `PUBLISHED_FIXTURE_NAMES`, `PRIVATE_INJECTION_FIXTURE_NAME`
- 이관: 규칙 문서(`shrimp-rules.md` 디렉토리 표, `CLAUDE.md` 명령어)의 `tests/`·`test` 스크립트 반영은 Task 030, 데이터 소스 응답(`databases.retrieve` 등) 픽스처는 Task 027에서 추가
