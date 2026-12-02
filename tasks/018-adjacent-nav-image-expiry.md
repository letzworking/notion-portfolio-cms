# Task 018: 상세 이전/다음 이동 및 노션 이미지 만료 대응 (F004)

> 기준: `docs/ROADMAP.md` Phase 4 / 예상 1~1.5일 / 관련 기능: F004 / 상태: ✅ 완료
> 선행: Task 014(상세 실데이터), Task 012(목록 정렬). 참고 예시: `tasks/014-detail-body-real-data.md`, `tasks/013-home-featured-real-data.md`

## 개요

상세 페이지 하단에 **이전/다음 프로젝트 이동**을 추가한다. 기준은 목록 기본 정렬(최근 수정일 내림차순)이고, 공개 목록에서만 계산하므로 공개 해제된 프로젝트는 자동으로 건너뛴다. 또한 노션 `file` 타입 이미지 URL(약 1시간 후 만료)이 깨졌을 때 **대체 표시**를 보이도록 한다. (Task 014에서 이관된 항목)

## 설계 메모 (구현 전 확인)

- **정렬 기준 일원화**: 현재 `getProjects()`는 `updatedAt.localeCompare`로, 목록 페이지는 `sortProjects`(`Date.parse` + 제목순)로 정렬해 동률 처리가 다르다. 이전/다음은 **`filters.ts`의 `sortProjects`를 단일 기준**으로 계산한다 (목록과 항상 같은 순서).
- **방향 정의**: 목록이 "최신 → 오래된" 순서이므로 **이전 = 목록에서 바로 앞(더 최신)**, **다음 = 바로 뒤(더 오래된)**. 컴포넌트에 같은 의미로 문구를 단다.
- **필터와 무관**: 이전/다음은 사용자가 거친 필터가 아니라 **전체 공개 프로젝트의 기본 정렬** 기준이다 (URL로 필터 상태를 이어받지 않음).
- **노션 호출 없음**: `getProjects()`(캐시·중복 제거) 결과에서 순수 함수로 계산하므로 추가 노션 호출이 없다. 상세 페이지가 이미 `getProjectById`로 같은 목록을 읽는다.
- **실패 시 섹션만 숨김**: 인접 계산이 실패해도 페이지 전체는 유지한다. `notFound()` 등 Next 제어 오류는 다시 던진다(`isNextControlError`, Task 014 방식).
- **이미지 만료의 실제 원인**: 노션 `file` URL은 서명된 S3 주소로 약 1시간 후 만료된다. ISR(300초)이 URL을 새로 받아 주지만 **방문이 없던 구간 후 첫 방문자는 이전(stale) 페이지**를 받을 수 있고, `next/image` 최적화 경로도 만료된 원본을 가져오지 못해 실패한다. 프록시는 범위 외(MVP 이후)이므로 **실패 시 대체 표시**로 대응한다.
- **SSR 이미지의 `onError` 함정**: 서버에서 렌더된 `<img>`가 하이드레이션 전에 이미 실패하면 React `onError`가 호출되지 않는다. 마운트 시 `img.complete && naturalWidth === 0`도 확인한다.
- **대체 표시 범위**: 본문 이미지(`ImageBlockView`), 카드 커버(`ProjectCard`), 상세 커버. 카드·커버는 기존 "이미지 없음" 플레이스홀더와 같은 모양, 본문 이미지는 `alt`/캡션을 담은 안내 상자.

## 관련 파일

- [x] `src/lib/utils/adjacent.ts` (신규: `findAdjacentProjects(projects, id)` 순수 함수, 정렬은 `sortProjects` 사용)
- [x] `src/lib/services/project.service.ts` (`getAdjacentProjects(id)`: `getProjects()` 기반, 비공개·미존재 id는 둘 다 `null`)
- [x] `src/components/project/project-pager.tsx` (신규: `nav aria-label`, 이전/다음 링크, 끝에서 비활성 표시)
- [x] `src/components/common/fallback-image.tsx` (신규 클라이언트 컴포넌트: `next/image` + `onError`/하이드레이션 전 실패 감지 → 대체 표시)
- [x] `src/components/notion/image-block.tsx`, `src/components/project/project-card.tsx`, `src/app/projects/[id]/page.tsx` (이미지를 `FallbackImage`로 교체, 이전/다음 섹션 추가)

## 수락 기준

- [x] 이전/다음 이동 순서가 `/projects` 기본 목록 순서와 정확히 같다
- [x] 첫 프로젝트는 "이전", 마지막 프로젝트는 "다음"이 비활성(링크 아님, `aria-disabled`)이다
- [x] 공개 프로젝트가 1건이면 둘 다 비활성이다
- [x] 공개 해제된 프로젝트는 이전/다음 대상에서 제외된다
- [x] 이미지 로드가 실패하면 레이아웃이 무너지지 않고 대체 표시가 나타난다 (본문 이미지·카드 커버·상세 커버)
- [x] 인접 계산이 실패해도 상세 페이지 나머지는 정상이다
- [x] 키보드만으로 이전/다음 이동 가능하고 링크 이름에 대상 제목이 포함된다
- [x] 정상 이미지는 기존과 동일하게 최적화·표시된다 (회귀 없음)
- [x] `npm run check-all` 통과
- [x] `npm run build` 통과
- [x] 비공개 필드가 HTML·RSC 페이로드에 노출되지 않음

## 구현 단계

- [x] 1. `findAdjacentProjects` 순수 함수 구현 (불변, `sortProjects` 사용)
- [x] 2. 순수 함수 단독 검증: 중간·첫·마지막·1건·0건·미존재 id·`updatedAt` 동률·해석 불가 날짜
- [x] 3. `getAdjacentProjects(id)` 서비스 함수 추가
- [x] 4. `ProjectPager` 구현 (비활성 표시는 링크 대신 `span aria-disabled`, 대상 제목 줄임 처리, 모바일 1열/데스크톱 2열)
- [x] 5. 상세 페이지에 `try/catch`로 섹션 추가 (실패 시 숨김, 제어 오류 재던짐)
- [x] 6. `FallbackImage` 구현 및 적용 (하이드레이션 전 실패 처리 포함)
- [x] 7. 만료 시각 확인: 노션 `file` URL의 만료 파라미터를 읽어 재검증 주기와의 관계를 기록
- [x] 8. `check-all`·`build` 실행
- [x] 9. Playwright MCP 테스트 수행 및 결과 기록

## 테스트 체크리스트 (Playwright MCP)

> 프로덕션 빌드 기준. 공개 대상은 3건이라 순서가 첫/중간/마지막을 모두 확인할 수 있다.

**정상**

- [x] `/projects` 목록 순서를 읽은 뒤, 각 상세의 이전/다음 링크 대상이 목록상 앞/뒤 항목과 일치
- [x] 이전/다음 클릭으로 연속 이동(첫 → 마지막 → 되돌아오기)하고 URL·제목이 맞다
- [x] 노션 `file` 이미지가 있는 경우 새 서명 URL로 갱신됨을 확인 (두 번의 재검증 간 URL 비교)

**경계**

- [x] 첫 프로젝트: "이전" 비활성(포커스·클릭 불가), 마지막 프로젝트: "다음" 비활성
- [x] 공개 1건: 둘 다 비활성 (순수 함수 단독 검증 + 가능하면 노션 임시 변경, 변경 시 사용자 승인 후 원복. 재검증은 Task 017 API 활용 가능)
- [x] 공개 해제한 프로젝트가 인접이던 경우 건너뛰어 그 다음 항목이 연결된다 (임시 변경, 승인 후 원복)
- [x] 비공개·미존재 id 상세는 404이고 이전/다음 계산이 호출되지 않는다
- [x] 제목이 매우 긴 이웃 프로젝트: 줄임 처리되고 375px에서 가로 스크롤 없음

**오류**

- [x] `browser_run_code_unsafe` 등으로 `/_next/image` 및 원본 이미지 요청을 abort → 본문 이미지·카드 커버·상세 커버 모두 대체 표시, 레이아웃 유지
- [x] 하이드레이션 전에 이미 실패한 이미지도 대체 표시 (JS 로드 지연 상황에서 확인)
- [x] 임시 훅으로 인접 계산을 실패시키면 이전/다음 섹션만 사라지고 나머지는 정상, 프로덕션 HTML에 오류 문구·스택 0건 (훅 제거 확인)

**접근성·UI**

- [x] `browser_snapshot`에서 `navigation` 역할과 이름, 링크 이름(대상 제목 포함), 비활성 항목의 `aria-disabled` 확인
- [x] Tab 순서(본문 → 이전 → 다음)와 포커스 표시, 375px/1280px, 라이트/다크 대비 AA

**공통**

- [x] 콘솔 에러 0건 (의도적으로 abort한 이미지 요청 제외)
- [x] 보안: 상세 HTML·RSC에 비공개 행 제목·id가 이전/다음 데이터로 새어 나가지 않음, 비공개 속성명 0건

## 테스트 결과

프로덕션 빌드 + Playwright MCP. 공개 대상 3건(목록 순서: 해봄 AI → 실록 → daily-tarot). `check-all`·`build` 통과. 순수 함수 단독 검증(`findAdjacentProjects`: 중간·첫·마지막·1건·0건·미존재 id·원본 불변·`updatedAt` 동률(제목순)·해석 불가 날짜·공개 해제 항목 건너뜀) 10항목 통과.

**정상** — 통과

- 세 상세 모두 이전/다음 링크 대상이 `/projects` 목록상 앞/뒤 항목과 일치.
- 클릭으로 해봄 AI → 실록 → daily-tarot → 실록 → 해봄 AI 연속 이동, URL·제목 일치.
- `navigation` 역할·이름 `프로젝트 이동`, 링크 이름에 대상 제목 포함(`이전 프로젝트 해봄 AI (haebom-ai)`), Tab 순서는 본문 링크 → 이전 → 다음, 다크 모드에서 대비·포커스 표시 정상.
- 정상 이미지(본문 unsplash 이미지)는 기존처럼 `/_next/image`로 최적화되어 표시(회귀 없음).
- 노션 `file` 이미지의 새 서명 URL 갱신(두 번의 재검증 간 URL 비교): 현재 공개 3건에는 노션 `file` 타입 이미지·대표 이미지가 없어(본문 이미지는 외부 unsplash URL) 실측 불가. 서명 URL은 약 1시간(`X-Amz-Expires`) 만료이고 ISR은 300초이므로 정상 재생성되는 한 만료 전에 갱신되며, 방문이 없던 구간 뒤 첫 방문자의 stale 페이지는 대체 표시로 대응한다. 2026-12-02 재조사: 공개 3건 모두 `대표 이미지`(file) 속성 값이 비어 있어 **해당 없음**(이미지 업로드·수정은 하지 않음). file 이미지를 넣은 실데이터가 생기면 재검증 필요.

**경계** — 통과 (노션 실데이터 재검증 완료)

- 첫 프로젝트(해봄 AI): 이전이 `span aria-disabled="true"`(링크 아님, 포커스·클릭 불가, tabindex 없음), 마지막(daily-tarot): 다음이 같은 방식으로 비활성.
- 공개 1건 / 공개 해제된 인접 건너뜀: 노션 실데이터로 재검증 완료(2026-12-02). 실록 공개 해제 후 재검증 → 해봄 AI의 다음이 daily-tarot으로 연결, daily-tarot의 이전이 해봄 AI, 실록 상세 404. 실록만 공개 → 상세의 이전/다음 둘 다 비활성(`aria-disabled`). 순수 함수 검증(위 10항목)도 병행. 상세는 Task 019 참고.
- 미존재 id 상세는 404이고 HTML에 이전/다음 섹션 없음(인접 계산 미호출).
- 375px에서 가로 스크롤 없음(대상 제목은 `truncate`, 모바일 1열). 매우 긴 제목의 이웃 프로젝트는 실데이터에 없어 줄임 처리는 CSS(`truncate`, `min-w-0`) 기준으로 확인.

**오류** — 통과

- `/_next/image`·외부 이미지 요청을 abort: 본문 이미지(안내 상자 + alt, 185px 높이), 카드 커버(목록·홈, 기존 `ImageOff` 플레이스홀더, 184px로 레이아웃 유지), 상세 커버(183px) 모두 대체 표시, 가로 스크롤 없음. 카드·커버 검증을 위해 실데이터에 커버가 없어 서비스에 임시 훅(모든 프로젝트에 가짜 커버 URL)을 넣어 빌드·검증했고 제거했다.
- 하이드레이션 전 실패: JS 청크 로드를 3초 지연시킨 상태에서 이미지가 이미 `complete && naturalWidth === 0`(깨짐)이었고, 하이드레이션 후 대체 표시로 바뀜.
- 인접 계산 실패 주입(임시 훅 `TEST_FAIL_ADJACENT`, 훅이 던지도록 해 빌드·기동): 상세 200, 이전/다음 섹션만 사라지고 `h1`·본문 정상, HTML에 오류 문구·스택 0건. 훅은 제거했고 `grep`으로 잔존 0건 확인, 최종 빌드는 훅 없이 수행.

**공통**

- 콘솔 에러: 의도적으로 abort한 이미지 요청 외 0건.
- 보안: 상세·목록·홈의 HTML·RSC에 키·`NOTION_`·DB ID·data source·로컬 경로 패턴 0건. 이전/다음 데이터는 공개 목록의 `id`·제목만 사용.

## 변경 사항 요약

- 추가: `src/lib/utils/adjacent.ts`(`findAdjacentProjects`, `sortProjects` 단일 기준), `src/components/project/project-pager.tsx`(`nav aria-label="프로젝트 이동"`, 이전 = 목록에서 바로 앞(더 최근), 다음 = 바로 뒤(더 오래된), 끝은 `span aria-disabled`, 제목 `truncate`, 모바일 1열·데스크톱 2열), `src/components/common/fallback-image.tsx`(`next/image` + `onError` + 마운트 시 `complete && naturalWidth === 0` 확인)
- 수정: `src/lib/services/project.service.ts`(`getAdjacentProjects(id)` 추가, `getProjects()`의 정렬을 `sortProjects`로 교체해 목록·이전/다음·홈과 동률 처리를 일원화), `src/app/projects/[id]/page.tsx`(커버 `FallbackImage`, 하단 `ProjectPagerSection`: 실패 시 섹션만 숨김, Next 제어 오류는 재던짐), `src/components/notion/image-block.tsx`·`src/components/project/project-card.tsx`(`FallbackImage` 적용, 본문은 alt를 담은 안내 상자, 카드는 기존 플레이스홀더)
- 결정: 이전/다음은 필터와 무관하게 전체 공개 프로젝트 기본 정렬 기준. 노션 추가 호출 없음. 프록시는 범위 외.
- 의존성 추가 없음.
- 알려진 한계·이관: 노션 `file` 타입 이미지가 실데이터에 없어 만료 URL 갱신 실측은 하지 못했다. 공개 1건·공개 해제 건너뜀은 노션 실데이터로 재검증 완료.
