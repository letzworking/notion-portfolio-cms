# Task 025: 노션 변환·화이트리스트·재검증 요청 단위 테스트

> 기준: `docs/ROADMAP.md` Phase 6 / 예상 1일 / 관련 기능: F001, F010, F011 / 상태: ✅ 완료
> 선행: Task 024(Vitest 환경·픽스처). 참고 예시: `tasks/024-vitest-setup.md`. 완료 판정: 전환 기간 예외(`check-all`·`build` + 자동화 테스트).

## 개요

노션 응답을 공개 모델로 바꾸는 변환기와 보안 경계(화이트리스트, 재검증 요청 검증, 위험 링크 차단, 환경변수 스키마)를 **소스 변경 없이** 단위 테스트로 고정한다. 이후 노션 SDK·스키마·Next.js가 바뀌어도 공개 필드 유출이나 검증 완화가 생기면 CI에서 바로 잡히게 하는 것이 목적이다.

## 관련 파일

- [x] `tests/unit/notion-parser.test.ts` (공개 조건, 필드 매핑, 화이트리스트, Zod 경계)
- [x] `tests/unit/revalidate-request.test.ts` (본문 스키마, 시크릿 판별·추출·비교, 클라이언트 식별자)
- [x] `tests/unit/safe-url.test.ts`, `tests/unit/seo.test.ts`, `tests/unit/image-hosts.test.ts`, `tests/unit/env.test.ts`
- [x] 참고(변경 없음): `src/lib/utils/notion-parser.ts`, `revalidate-request.ts`, `safe-url.ts`, `seo.ts`, `src/lib/image-hosts.ts`, `src/lib/env.ts`, Task 024 픽스처

## 수락 기준

- [x] 정상·오류·경계·보안 케이스가 각 1개 이상
- [x] 공개 대상 픽스처 3건이 기대 `Project`와 깊은 비교로 일치
- [x] 비공개 속성이 주입된 픽스처에서도 결과에 비공개 속성명·값이 0건
- [x] 대상 파일 라인 커버리지 90% 이상
- [x] 소스(`src/`) 변경 없음 (동작은 테스트로 고정만 한다)
- [x] `npm run check-all`, `npm run build` 통과

## 구현 단계

- [x] 1. `notion-parser`: 공개 조건 4종 + 경계, 필드 매핑 3건 깊은 비교, 화이트리스트(키 집합, 비공개 속성 제거 전후 동일 결과), Zod 경계
- [x] 2. `revalidate-request`: 본문 스키마(허용·거절·입력 비반사), 시크릿 4개 함수, 클라이언트 식별자
- [x] 3. 보조: `safe-url`, `seo`(description·OG 이미지·페이지 메타데이터), `image-hosts`, `env`
- [x] 4. 커버리지 확인, 소스를 일부러 깨뜨려 테스트가 잡는지 시험(변조 4종), 결과 기록

## 테스트 체크리스트 (자동화: Vitest)

**notion-parser (F001·F011)**

- [x] 정상: 공개 대상 3건이 기대 `Project`와 일치 (대표·external 이미지·GitHub 링크 / file 이미지·최근 수정일 비어 `last_edited_time` 대체 / 모두 빈 값)
- [x] 정상: 페이지 커버 대체, 속성 이미지가 커버보다 우선, 시간대 포함 날짜의 UTC 변환, 링크 라벨(GitHub·하위 도메인·가짜 도메인)
- [x] 오류: 프로젝트명·진행 상태 누락 → `null` + 경고(필드 경로만 기록), 둘 다 누락이면 필드 모두 기록, 진행 상태 속성 타입 변경 → `null`
- [x] 오류: 수정일 속성·`last_edited_time` 모두 해석 불가 → `null`, 수정일만 해석 불가 → `last_edited_time` 대체
- [x] 경계: 알 수 없는 상태 → `검토중` 유지 + 경고, 허용 상태 6종 통과(경고 없음), 공백뿐인 제목, 2000자 제목·이모지·특수문자, 빈 핵심 성과
- [x] 경계: `javascript:`·`data:`·`ftp:`·해석 불가 주소 무시(항목 유지), 선택 필드(개발언어·기술 스택·링크·내용) 타입 변경 시 해당 필드만 비움
- [x] 공개 조건: AI+공개 / AI+비공개 / 기타+공개 / 기타+비공개 / 복수 카테고리 / 빈 카테고리 / 속성 없음 / 카테고리 이름 정확 일치
- [x] 보안: 결과 키가 `Project` 필드를 벗어나지 않음(전부 있으면 정확히 일치), 비공개 속성 주입 픽스처 결과에 속성명 5종·표식 0건
- [x] 보안: 비공개 속성을 지운 페이지와 결과가 완전히 동일(읽지 않는다는 증거), 새 속성이 추가돼도 결과 동일, 경고 로그에 값·위험 주소 미포함

**revalidate-request (F010)**

- [x] 정상: 태그 `projects`·`project:{32자}`·`project:{UUID}`·대문자 id, 경로 `/`·`/projects`·`/projects/{id}`, tag+path 동시
- [x] 오류: 허용 목록 밖 태그(7종)·경로(9종), tag·path 모두 없음, 객체 아님(null·문자열·배열·숫자·boolean·undefined), 문자열 아님, 둘 다 잘못됨
- [x] 경계: 100자 초과, 대소문자(`Projects`), 끝 슬래시·쿼리·상위 경로 이동
- [x] 보안: 알 수 없는 필드는 거절하고 필드 이름도 되돌려주지 않음, 실패 결과에 입력값(시크릿처럼 보이는 값) 미포함
- [x] `isUsableSecret`: 미설정·빈 값·15자 거절, 16자 허용, `change-me…`(대소문자 무관) 거절
- [x] `extractSecret`: 헤더, Bearer(대소문자·공백), 우선순위, 형식 불일치 → 빈 문자열, 쿼리 미지원
- [x] `isSecretValid`: 같은 값·다른 값·길이가 다른 값(빈 값·10,000자 포함)·대소문자·공백·멀티바이트
- [x] `getClientIdentifier`: `x-forwarded-for` 첫 값, `x-real-ip` 대체, 빈 값 처리, `unknown`, 64자 제한

**보조 모듈**

- [x] `safe-url`: http·https·mailto 허용, 위험 프로토콜 5종·대소문자·앞 공백·탭/줄바꿈 우회·상대 경로·해석 불가 거절
- [x] `seo.buildDescription`: 우선순위(summary → highlight → 기본 설명), 공백 정리, 150자 경계(150 유지 / 151 → 말줄임), 이모지 비분할, 끝 공백 제거, 사용자 지정 길이, 빈 기본 설명
- [x] `seo.pickOgImageUrl`·`buildPageMetadata`: 만료형·http·해석 불가 제외, 홈 템플릿 미적용, 기본 OG 이미지 명시, article 수정 시각
- [x] `image-hosts`: 등록 호스트 https만 최적화, 접미 도메인·사용자 정보(`@`)·경로 위장 거절, 만료형 판별(호스트·서명 파라미터), 해석 불가는 만료형 취급
- [x] `env`: 빈 `REVALIDATE_SECRET` 미설정 취급, 15자 거부, `NEXT_PUBLIC_BASE_URL` 기본값·빈 문자열 거부·형식 오류, `NOTION_API_KEY` 접두(`secret_`·`ntn_`)·누락·오류 메시지에 값 미포함, DB ID 32자, `NODE_ENV` 허용값

## 테스트 결과

실행일 2026-12-04, Vitest 5.1.2.

- `npm run test`: **8개 파일 134개 테스트 통과** (Task 024의 14개 포함, 이번에 추가 120개)
- 커버리지(대상 파일): `notion-parser.ts` 라인 100%·분기 92.85%, `revalidate-request.ts` 100%/100%, `safe-url.ts` 100%/100%, `seo.ts` 100%/100%
- `npm run check-all`·`npm run build` 통과

### 테스트가 실제로 잡는지 시험 (소스 변조 후 `git checkout`으로 원복, `src/` 변경 0건 확인)

| 변조                                              | 결과                                                           |
| ------------------------------------------------- | -------------------------------------------------------------- |
| 공개 조건에서 카테고리 검사를 제거(`&&` → `\|\|`) | **4개 실패** (AI+비공개, AI 아님+공개, 빈 카테고리, 정확 일치) |
| 재검증 시크릿 최소 길이 16 → 1                    | **1개 실패** (`isUsableSecret`)                                |
| 안전 프로토콜에 `javascript:` 추가                | **2개 실패** (위험 프로토콜, 우회 시도)                        |
| 상수 시간 비교 `timingSafeEqual` → `a.equals(b)`  | **통과 (잡지 못함)** — 아래 참고                               |

### 알려진 한계

- **상수 시간 비교는 단위 테스트로 검증할 수 없다.** 일반 비교로 바꿔도 결과 값이 같아 기능 테스트로는 구분되지 않는다(타이밍 차이 측정은 불안정). 대신 `isSecretValid`의 **결과 정확성**(길이가 다른 값·접두 일치·멀티바이트)만 고정했고, 상수 시간 성질은 코드 리뷰 대상으로 남긴다.
- Vitest 5의 `text` 커버리지 표는 **100%인 파일을 숨긴다.** 표에 파일이 보이지 않아도 누락이 아니다. 정확한 수치는 `--coverage.reporter=json-summary`로 확인한다 (Task 026의 임계값 검증에서 참고).
- `src/lib/image-hosts.ts`·`src/lib/env.ts`는 커버리지 include(`src/lib/filters.ts`, `src/lib/utils/**`) 밖이라 수치에는 잡히지 않지만 테스트는 작성했다.

## 변경 사항 요약

- **추가**: `tests/unit/notion-parser.test.ts`, `revalidate-request.test.ts`, `safe-url.test.ts`, `seo.test.ts`, `image-hosts.test.ts`, `env.test.ts`, 이 작업 파일
- **수정/소스 변경 없음** (`src/` 0건). Task 023에서 확인된 `env.ts` 동작(빈 `REVALIDATE_SECRET` 미설정 취급, 빈 `NEXT_PUBLIC_BASE_URL` 거부)은 동작을 바꾸지 않고 테스트로만 고정했다.
