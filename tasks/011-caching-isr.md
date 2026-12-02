# Task 011: 캐싱 및 ISR 기본 적용 (F010)

> 기준: `docs/ROADMAP.md` Phase 3 / 예상 1일 / 관련 기능: F010 / 상태: 완료

## 개요

노션 호출을 `unstable_cache`로 캐싱(300초)하고, 태그·키를 상수로 정리했다. Next 15에서 **장애 시 stale 유지가 자동으로 되지 않는 것을 확인**해 서비스에 폴백을 추가했다.

## 검증으로 확인한 사실

| 항목                          | 결과                                                                                                      |
| ----------------------------- | --------------------------------------------------------------------------------------------------------- |
| 반복 요청 캐시 적중           | 4회 요청에 노션 조회 1회 (로그 `프로젝트 목록 조회 성공` 1건)                                             |
| 태그 독립성                   | `projects` 태그 무효화 시 `project:x` 캐시 유지, 반대도 동일 (요청을 분리하면 재조회 후 안정화)           |
| **장애 시 stale**             | `unstable_cache`는 만료 후 재조회가 실패하면 **이전 값을 주지 않고 오류를 던진다** (HTTP 500) → 폴백 필요 |
| 폴백 적용 후                  | 만료 후 장애여도 마지막 성공 목록 반환(200), 복구 후 다음 만료 때 갱신                                    |
| 콜드(캐시·메모리 없음) + 장애 | 오류 유지 (사용자용 메시지, 에러 UI 대상)                                                                 |
| 라우트 세그먼트 `revalidate`  | **상수 import 불가** (`Invalid segment configuration export`) → 리터럴 `300` + 동기화 주석                |
| 동시성 제한기                 | 10개 작업에 최대 동시 3, 한 작업 실패해도 대기열 진행, 잘못된 상한 거부                                   |

## 변경 사항

- `constants.ts`: `CACHE_TAGS.project(id)`(`project:{id}`), `CACHE_KEYS`, `NOTION_MAX_CONCURRENCY`(3)
- `cache.ts`: `createCachedFetcher(fetcher, keyParts, tags?)` — 대상별 키·태그 지정 (Task 014 본문 캐시용)
- `utils/concurrency.ts`(신규): `createLimiter(max)`
- `notion.ts`: `limitNotion` 제한기, 모든 노션 호출이 경유
- `project.service.ts`: 키 상수 사용, 목록 조회를 제한기로 감쌈, `lastGoodProjects` 폴백(장애 시 마지막 성공 데이터 + 경고 로그)
- `app/page.tsx`, `app/projects/[id]/page.tsx`: `export const revalidate = 300`. `/projects`는 `searchParams`로 동적이라 데이터 캐시(300초)만 적용

## 태그 설계 (Task 017 재검증 API 기준)

- `projects`: 목록 데이터 (DB 속성 변경)
- `project:{id}`: 해당 프로젝트의 본문 블록 (Task 014에서 사용)

## 한계

- 폴백은 **프로세스 메모리**라 서버리스 콜드 스타트 직후에는 비어 있다 (그때는 에러 UI). MVP에서는 허용한다.
- 폴백 값도 `unstable_cache`에 300초 동안 저장되므로 장애 중에는 5분마다 한 번씩만 재시도한다.
- 개발 서버는 `.next/cache`에 캐시가 남아 재기동해도 유지된다. 오류 시나리오 테스트 전에는 `.next`를 지운다.
- 값(300)을 바꿀 때는 `constants.ts`와 두 페이지의 리터럴을 함께 수정한다.

## 수락 기준

- [x] 반복 요청이 캐시로 대체됨 (서버 로그 확인)
- [x] 장애 시 stale 유지 또는 에러 UI (폴백 + 콜드 시 에러)
- [x] 태그별 캐시 독립성
- [x] 노션 병렬 호출 동시성 제한
- [x] 임시 테스트 코드(장애 주입 훅, 테스트 라우트, 재검증 8초) 제거, `check-all`·`build` 통과
