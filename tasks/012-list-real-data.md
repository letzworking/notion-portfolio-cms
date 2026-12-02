# Task 012: 프로젝트 목록·기본 필터 실데이터 연동 (F002, F003)

> 기준: `docs/ROADMAP.md` Phase 3 / 예상 1일 / 관련 기능: F002, F003 / 상태: 완료

## 개요

`/projects`의 데이터 소스를 mock 어댑터에서 `project.service`로 교체했다 (import 한 줄). 필터·정렬 로직(`lib/filters.ts`)은 그대로 실데이터에 적용된다.

## 변경 사항

- `src/app/projects/(list)/page.tsx`: `getProjects` import를 `@/lib/services/project.service`로 교체 (Phase 2 안내 주석 제거)

## 테스트 결과 (실데이터: 공개 3건)

| 쿼리                                         | 기대(노션 기준)      | 결과                                                 |
| -------------------------------------------- | -------------------- | ---------------------------------------------------- |
| 없음                                         | 3건, 수정일 내림차순 | 해봄 AI(11/05) → 실록(10/14) → daily-tarot(08/26) ✅ |
| `status=운영중` / `진행중`                   | 각 1건               | ✅ 해봄 AI / 실록                                    |
| `lang=Java`                                  | 1건                  | ✅ 실록                                              |
| `lang=TypeScript`                            | 2건                  | ✅ 해봄 AI, daily-tarot                              |
| `lang=Java&lang=TypeScript`                  | 3건 (OR)             | ✅                                                   |
| `status=완료&lang=TypeScript`                | 1건 (AND)            | ✅ daily-tarot                                       |
| `status=완료&lang=Java`                      | 0건 → 빈 상태        | ✅ "조건에 맞는 프로젝트가 없습니다" + 초기화        |
| `q=tarot`                                    | 1건                  | ✅                                                   |
| 존재하지 않는 키워드 / 5000자 키워드         | 0건, 오류 없음       | ✅ (50자로 잘림)                                     |
| `status=bogus&lang=Rust`, `status[]=x&q[]=y` | 무시하고 전체 3건    | ✅                                                   |

- 브라우저: Java 체크 시 URL `?lang=Java` 동기화 + 1건, "필터 초기화" 후 `/projects` 3건, 콘솔 오류 0건
- 캐시: 약 14회 요청에 노션 조회 1회 (서버 로그)
- 보안: 경계 행(사초·robocopy)·비공개 속성명·API 키·DB ID·시크릿 HTML 0건
- 장애(잘못된 `NOTION_API_KEY`): 사용자용 문구 "프로젝트 목록을 불러오지 못했습니다" + "다시 시도"/"홈으로". **프로덕션 빌드**에서 HTML·RSC에 `API token`·`APIResponseError`·`stack`·키 0건 (개발 모드는 오류 상세를 내보내므로 누출 판정에 쓰지 않음)

## 발견 사항·이관

- 필터 개발언어 선택지는 고정 목록(Java·Python·Kotlin·TypeScript·JavaScript·문서 전용)이라 결과 0건이 되는 옵션이 보인다 → Task 016(동적 언어 옵션)
- `/projects/[id]`·홈은 아직 mock (Task 013·014에서 전환). 공개 0건 실데이터 확인은 노션 변경 승인이 필요해 Task 015로 이관
- 개발 서버 Turbopack 폰트 오류가 한 번 더 재발 (`.next` 삭제 후 재기동으로 해결)

## 수락 기준

- [x] 필터 건수가 노션 기준과 일치, 정렬 최근 수정일 내림차순
- [x] 노션 조회 실패 시 에러 UI, 잘못된 쿼리·긴 키워드·0건 빈 상태 통과
- [x] 비공개 문자열 0건
- [x] `check-all`·`build` 통과
