# Task 017: 온디맨드 재검증 API 구현 (F010)

> 기준: `docs/ROADMAP.md` Phase 4 / 예상 1~1.5일 / 관련 기능: F010 / 상태: ✅ 완료
> 선행: Task 011(캐시 태그 구조), Task 003(스텁). 참고 예시: `tasks/011-caching-isr.md`, `tasks/010-notion-query-whitelist-zod.md`

## 개요

`POST /api/revalidate`를 구현한다. `REVALIDATE_SECRET`을 검증하고 `tag`/`path`로 `revalidateTag`·`revalidatePath`를 실행해, 노션 수정 내용을 300초를 기다리지 않고 즉시 반영한다. Zod로 요청을 검증하고 기존 `checkRateLimit`을 적용한다. 응답 규약은 200·400·401·405·429.

## 결정 필요 (오픈 이슈 5) — 착수 전 확인

| 항목                  | 기본안                                                                                         |
| --------------------- | ---------------------------------------------------------------------------------------------- |
| 재검증 주기           | **300초 유지** (`REVALIDATE_SECONDS`)                                                          |
| 노션 웹훅/자동화 연동 | **연동 구현은 범위 외.** API와 README의 사용 예시(curl, 노션 버튼 자동화 설정 안내)까지만 제공 |

노션 자동화(버튼 → 웹훅)가 **커스텀 헤더를 보낼 수 있는지**는 소유자가 노션 화면에서 확인해야 한다. 보낼 수 없다면 시크릿 전달 방식을 다시 정한다 (아래 설계 메모).

## 설계 메모 (구현 전 확인)

- **시크릿 전달은 헤더만 허용 (ROADMAP의 "또는 쿼리"와 다른 점, 확인 필요)**: 쿼리 문자열은 접근 로그·히스토리·프록시에 남는다. `x-revalidate-secret` 또는 `Authorization: Bearer` 헤더만 인정한다.
- **처리 순서**: 메서드 확인(405) → rate limit(429) → 시크릿(401) → 본문 크기·파싱·Zod(400) → 재검증 실행(200). rate limit을 인증보다 앞에 두어 시크릿 추측 시도도 제한한다.
- **시크릿 비교는 상수 시간**: 양쪽을 SHA-256으로 해시한 뒤 `crypto.timingSafeEqual`. 길이가 달라도 같은 경로로 처리한다.
- **서버에 시크릿이 없으면**: 모든 요청을 401로 거절하고 서버 로그에만 경고를 남긴다 (설정 여부를 응답으로 노출하지 않음).
- **허용 대상 화이트리스트**: `tag`는 `projects` 또는 `project:{id}`만, `path`는 `/`·`/projects`·`/projects/{id}`만 허용한다. 임의 태그·경로 재검증으로 캐시 전체를 흔드는 것을 막는다. `tag`와 `path` 중 최소 하나가 필요하고, 둘 다 올 수 있다.
- **입력 반사 금지**: 400 응답은 어떤 필드가 잘못됐는지만 알리고 입력값을 되돌려주지 않는다.
- **본문 한도**: 1KB 초과는 읽은 뒤 바로 400 (매우 긴 태그 문자열 방어). 빈 본문·JSON 아님·객체 아님도 400.
- **형식이 맞는 미존재 태그**: `project:{존재하지 않는 id}`는 200 (부작용 없음).
- **rate limit 한계**: 인메모리라 서버리스 인스턴스별로 따로 센다. MVP에서는 허용하고 README에 한계를 적는다. 기본 분당 10회.
- **`.env.local.example`의 시크릿은 자리표시 값**(`change-me-...`)이다. 테스트 전에 실제 값으로 교체하고(`openssl rand -hex 32`), 값은 길이 16 이상(`env.ts` 검증).
- **테스트 시 시크릿 노출 주의**: `browser_evaluate`로 시크릿을 보내면 도구 기록에 남는다. 실제 운영 시크릿 대신 **테스트 전용 임시 시크릿으로 서버를 띄워** 검증한다.
- **재검증 후 첫 요청의 STALE 여부**: Task 015에서 시간 만료 시에는 첫 요청이 `STALE`이었다. `revalidateTag` 직후에도 같은지 `x-nextjs-cache`로 확인해 기록하고, 즉시 반영이 안 되면 `path` 병행 호출 또는 응답 규약을 조정한다.

## 응답 규약

| 상태 | 조건                                                       | 본문(예)                                                            |
| ---- | ---------------------------------------------------------- | ------------------------------------------------------------------- |
| 200  | 재검증 성공                                                | `{ ok: true, revalidated: { tags: [...], paths: [...] }, at: ISO }` |
| 400  | 본문 없음·JSON 아님·형식 오류·한도 초과·허용되지 않은 대상 | `{ ok: false, error: 'INVALID_REQUEST', message }`                  |
| 401  | 시크릿 누락·불일치·서버 미설정                             | `{ ok: false, error: 'UNAUTHORIZED' }`                              |
| 405  | POST 외 메서드                                             | `Allow: POST` 헤더                                                  |
| 429  | 요청 과다                                                  | `Retry-After` 헤더                                                  |
| 500  | 재검증 실행 중 예외                                        | 일반 메시지만 (원인은 서버 로그)                                    |

모든 응답에 `Cache-Control: no-store`.

## 관련 파일

- [x] `src/app/api/revalidate/route.ts` (스텁 → 구현: 순서 처리, 405 처리)
- [x] `src/lib/utils/revalidate-request.ts` (신규: Zod 요청 스키마, 시크릿 상수 시간 비교, 클라이언트 IP 추출, 순수 함수)
- [x] `src/lib/constants.ts` (`REVALIDATE_HEADER`, `REVALIDATE_RATE_LIMIT`(횟수·윈도우), 본문 최대 길이)
- [x] `README.md` (재검증 사용법: curl 예시, 시크릿 생성·교체, 노션 버튼 자동화 안내, rate limit 한계)
- [x] `.env.local.example` (시크릿 생성 안내 문구 보강)

## 수락 기준

- [x] 올바른 시크릿 + 허용된 `tag`/`path` 호출 시 200이고, 호출 직후 `/`·`/projects`·상세에 노션 변경이 반영된다 (300초 대기 없음)
- [x] `tag: projects`는 목록·홈·상세 본문을, `tag: project:{id}`는 해당 본문만 갱신한다
- [x] 시크릿 누락·불일치 401, 잘못된 형식 400, GET 등 405, 한도 초과 429(`Retry-After`)
- [x] 응답·에러 메시지·서버 로그에 시크릿, 환경변수 값, 스택, 로컬 경로가 없다
- [x] 허용 목록 밖의 tag·path는 400이다 (`/api/...`, 외부 URL 형태, `../` 포함)
- [x] README에 사용법이 문서화되어 있다
- [x] `npm run check-all` 통과
- [x] `npm run build` 통과
- [x] 비공개 필드가 응답·HTML·RSC 페이로드에 노출되지 않음

## 구현 단계

- [x] 1. 오픈 이슈 5 기본안 확인, 시크릿 전달 방식(헤더 전용)·허용 대상 확정
- [x] 2. 테스트용 임시 시크릿 준비 (실제 `.env.local` 시크릿이 자리표시 값이면 교체 안내)
- [x] 3. 순수 함수 구현: Zod 스키마(태그·경로 화이트리스트, 길이 한도), 시크릿 비교, IP 추출
- [x] 4. 순수 함수 단독 검증 (Task 014 방식: 가짜 입력으로 정상·오류·경계 케이스 확인)
- [x] 5. 라우트 구현: 405 → 429 → 401 → 본문 파싱·검증 → `revalidateTag`/`revalidatePath` → 200, 공통 헤더·로깅(시크릿 제외)
- [x] 6. README·`.env.local.example` 갱신
- [x] 7. `check-all`·`build` 실행
- [x] 8. Playwright MCP 테스트 수행 및 결과 기록 (노션 임시 변경은 사용자 승인 후 원복)

## 테스트 체크리스트 (Playwright MCP)

> 프로덕션 빌드, **테스트 전용 임시 시크릿**으로 기동. 호출은 `browser_evaluate`의 `fetch`로 수행한다. rate limit(분당 10회) 때문에 **429 시나리오는 마지막에** 수행하거나 서버를 재시작한다.

**정상**

- [x] 노션 항목 수정(예: 요약 문구 임시 변경, 승인 후) → `tag: projects` 호출 200 → `/projects`·`/`·상세 새로고침 시 즉시 반영 (`x-nextjs-cache` 기록)
- [x] 노션 본문 수정 → `tag: project:{id}` 호출 → 해당 상세 본문만 갱신, 다른 상세는 캐시 유지
- [x] `path: /projects` 단독 호출, `tag`+`path` 동시 호출 모두 200
- [x] Authorization Bearer 방식도 동작
- [x] 변경한 노션 데이터 원복 후 재검증으로 원래 상태 복구 확인

**오류**

- [x] 시크릿 헤더 없음 / 불일치 / 빈 값 → 401 (응답 본문 동일, 차이로 추측 불가)
- [x] 서버에 시크릿이 없을 때(별도 기동) 올바른 값처럼 보내도 401
- [x] `tag: "foo"`, `tag: 123`, `tag: ["projects"]`, `path: "projects"`(슬래시 없음) → 400
- [x] `tag`·`path` 둘 다 없음 → 400
- [x] JSON이 아닌 본문, 배열/문자열 본문 → 400
- [x] GET·PUT·DELETE → 405 (`Allow` 확인)
- [x] 연속 11회 호출 → 11번째 429 + `Retry-After`, 윈도우 경과 후 다시 200
- [x] 429가 시크릿이 틀린 요청에도 적용된다 (인증 전 제한)

**경계**

- [x] 형식은 맞지만 존재하지 않는 `project:00000000-0000-0000-0000-000000000000` → 200, 다른 캐시 영향 없음 (태그별 독립성, Task 011 회귀)
- [x] 빈 본문 → 400
- [x] 10,000자 `tag`, 1KB 초과 본문 → 400
- [x] `path: "/api/revalidate"`, `"//example.com"`, `"/projects/../"`, `"/projects/<script>"`, 널 문자 포함 → 400
- [x] 허용 id 형식이지만 비공개 행의 id → 200 (재검증은 안전, 노출 없음) 후 상세는 계속 404

**보안**

- [x] 모든 응답 본문에 시크릿·`NOTION_API_KEY`·DB ID·스택·`C:\` 경로 0건
- [x] 400 응답이 입력값을 되돌려주지 않는다
- [x] 서버 로그에 시크릿이 기록되지 않는다 (로그 확인)
- [x] `Cache-Control: no-store`, CORS 허용 헤더(`Access-Control-Allow-Origin`) 없음, `OPTIONS` 응답 확인
- [x] 재검증 전후로 `/`·`/projects`·상세 HTML·RSC에 비공개 정보 0건

**공통**

- [x] 콘솔 에러 0건 (의도한 4xx 네트워크 응답 제외)

## 테스트 결과

프로덕션 빌드 + Playwright MCP(`browser_evaluate`의 `fetch`), **테스트 전용 임시 시크릿**(환경변수 주입, 실제 `.env.local` 값은 읽지 않음)으로 기동. 호출마다 `x-forwarded-for`를 달리해 분당 10회 제한을 피했고 429 시나리오는 마지막에 수행. 순수 함수 단독 검증(Zod 화이트리스트·시크릿 비교·IP 추출·입력 반사 없음) 37항목 통과.

**정상** — 통과 (노션 실데이터 재검증 완료)

- `tag: projects`, `path: /projects`, `tag+path` 동시, `Authorization: Bearer` 모두 200, `{ ok, revalidated: { tags, paths }, at }`.
- 재검증 직후 효과(`x-nextjs-cache` + 서버 로그): `tag: project:{A}` 호출 후 `/`·상세 B는 `HIT`, 상세 A만 `MISS`이고 A 본문만 다시 조회(태그별 독립성, Task 011 회귀). `tag: projects` 호출 후 `/`·상세 A·상세 B 모두 `MISS`이고 목록·본문을 다시 조회. 재검증 직후 첫 요청은 `STALE`이 아니라 `MISS`(새로 생성)이므로 `path` 병행 호출은 필요 없다. 이후 요청은 `HIT`.
- **노션 실데이터 재검증(2026-12-02, 사용자 승인)**: 해봄 AI `내용`을 임시 문구로, 실록 `대표`를 체크로 바꾼 뒤 재검증 전에는 홈·상세가 이전 내용(캐시 `HIT`, 대표 2건)을 유지하고, `tag: projects` 호출 직후 홈 `x-nextjs-cache: MISS`로 새로 생성되며 목록·홈·상세에 새 요약이 반영되고 홈 대표가 3건으로 늘었다(300초 대기 없음). 원복 후 재검증으로 복구 확인. 상세는 Task 019 "노션 실데이터 재검증" 참고.

**오류** — 통과

- 시크릿 헤더 없음·불일치·빈 값 모두 401이며 본문이 동일(`{"ok":false,"error":"UNAUTHORIZED"}`).
- 서버에 시크릿이 없는 별도 기동(`REVALIDATE_SECRET=` 빈 값, 포트 3001)에서 임시 시크릿을 보내도 401.
- `tag: "foo"`·`123`·`["projects"]`, `path: "projects"`, tag·path 모두 없음 → 400.
- JSON 아님·빈 본문·배열·문자열 본문 → 400.
- GET·PUT·DELETE → 405, `Allow: POST`.
- 같은 클라이언트로 연속 11회: 10회까지 401(틀린 시크릿), 11번째는 올바른 시크릿이어도 429 + `Retry-After: 60`(인증 전 제한 확인). 윈도우(61초) 경과 후 200.

**경계** — 통과

- 존재하지 않는 `project:00000000-0000-0000-0000-000000000000` → 200, 다른 캐시 영향 없음.
- 10,000자 `tag`·1KB 초과 본문 → 400. `path`가 `/api/revalidate`, `//example.com`, `/projects/../`, `/projects/<script>`, 널 문자 포함 → 400.
- 비공개 행 id: 실제 비공개 행(사초: AI+비공개, robocopy-backup-ui: 공개+AI 아님)의 id로 `project:{id}`(+`path: /projects/{id}`) 재검증을 보내 모두 200, 응답 본문에 제목·CANARY 문자열 없음, 이후 두 id의 상세는 404·HTML/RSC에 제목·id 노출 0건(요청 URL이 404 페이지에 되돌려지는 자기 id 제외).

**보안** — 통과

- 모든 응답 본문에 시크릿·`NOTION_API_KEY`·DB ID·스택·로컬 경로 0건. 400 응답은 `tag`/`path`/`body` 필드 이름만 알리고 입력값(스크립트 문자열·긴 문자열·추가 키)을 되돌려주지 않는다.
- 서버 로그(시크릿 오입력·정상 호출 포함)에 임시 시크릿·틀린 시크릿 값 0건, 스택·로컬 경로 0건. 로그에는 `tag`/`path`만 기록.
- `Cache-Control: no-store`, `Access-Control-Allow-Origin` 없음, `OPTIONS` → 204 `Allow: POST, OPTIONS`.
- 재검증 전후 `/`·`/projects`·상세 HTML에서 키·`NOTION_`·DB ID·임시 시크릿 패턴 0건.

**공통**

- 콘솔 에러는 의도한 4xx 응답(브라우저의 "Failed to load resource")만 있었고 그 외 0건.
- 미검증: 500(재검증 실행 중 예외) 경로는 일으킬 방법이 없어 코드 검토로만 확인.

**재테스트 내역(결함 수정)**: 1차 점검에서 `OPTIONS`가 Next 기본 응답(모든 메서드를 `Allow`로 나열)이라 규약과 어긋나 `OPTIONS` 핸들러를 추가하고 재빌드 후 재확인했다.

## 변경 사항 요약

- 구현: `src/app/api/revalidate/route.ts`(405 → rate limit 429 → 시크릿 401 → 본문 크기·파싱·검증 400 → `revalidateTag`/`revalidatePath` 200, 500은 일반 메시지, 공통 `Cache-Control: no-store`, OPTIONS 204)
- 추가: `src/lib/utils/revalidate-request.ts`(Zod 화이트리스트 스키마, 입력 반사 없는 오류 필드 요약, 헤더 시크릿 추출, SHA-256+`timingSafeEqual` 비교, 자리표시 시크릿 판별, 클라이언트 식별자 추출)
- 수정: `src/lib/constants.ts`(`REVALIDATE_HEADER`, `REVALIDATE_MAX_BODY_BYTES`, `REVALIDATE_RATE_LIMIT`), `src/lib/env.ts`(`REVALIDATE_SECRET` 빈 문자열을 미설정으로 취급), `README.md`(재검증 사용법·시크릿 생성·노션 자동화 안내·rate limit 한계), `.env.local.example`(시크릿 안내 보강)
- 결정: 시크릿은 헤더만 허용(쿼리 미지원), 서버 시크릿이 없거나 `change-me`로 시작하는 자리표시 값이면 모두 401. 클라이언트별 분당 10회에 더해 `x-forwarded-for` 위조 우회를 막는 전역 분당 60회 안전망을 추가했다(인메모리라 서버리스에서는 인스턴스별). 오픈 이슈 5는 300초 유지·웹훅 연동 미구현·README 안내로 처리.
- 의존성 추가 없음.
- 알려진 한계·이관: 노션 실데이터 시나리오(요약 변경 반영·원복 복구·비공개 행 id)는 재검증 완료. 노션 자동화가 커스텀 헤더를 보낼 수 있는지는 소유자 확인 필요. 500 경로는 코드 검토만.
