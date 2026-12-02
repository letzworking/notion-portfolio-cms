# Task 021: 접근성·반응형·다크모드 품질 점검 (F012, F015)

> 기준: `docs/ROADMAP.md` Phase 5 / 예상 1일 / 관련 기능: F012, F015 / 상태: ✅ 완료
> 선행: Task 009(상태 UI), Task 016(필터 칩·결과 건수), Task 018(이전/다음·이미지 대체), Task 020(메타). 참고 예시: `tasks/018-adjacent-nav-image-expiry.md`, `tasks/020-seo-og-meta.md`

## 개요

WCAG 2.1 AA 기준으로 접근성(랜드마크·제목 계층·건너뛰기 링크·포커스·대체 텍스트·명도 대비), 반응형(320~1440px 가로 스크롤 없음·터치 대상·확대·모션 감소), 다크모드(깜빡임 없음·테마 토글 접근성)를 점검하고, 발견한 결함을 **스타일·마크업·속성 위주로 최소 수정**한다. 기능 로직은 건드리지 않는다. 점검은 프로덕션 빌드(`npm run start`)에서 Playwright MCP로 수행하고 대비는 `browser_evaluate`로 계산한 수치로 기록한다.

## 현재 상태 (코드 확인)

- **랜드마크**: `layout.tsx`가 `Header(<header>+<nav>)` · `<main className="flex-1">` · `Footer(<footer>)`를 한 번씩 쓴다. 하위 페이지·`PageState`·404는 자체 `main`을 만들지 않는다. 상세 `ProjectPager`는 `<nav aria-label="프로젝트 이동">`. 헤더 `nav`에는 `aria-label`이 없다(상세 하단 nav와 구분 불가).
- **건너뛰기 링크 없음**: 본문 바로가기 링크도, `main`의 `id`도 없다 → 추가 필요.
- **제목 계층**: 홈 h1(소유자 이름)→h2(대표 프로젝트)→카드 h3, 목록 h1→카드 h2, 상세 h1→본문 `headingOffset=1`(노션 H1→h2…)·상한 h6, `PageState` h1. 404·에러는 h1 하나. 상세 본문 노션 H3→h4로 h2→h4 건너뜀 가능성은 노션 데이터 의존이므로 확인만 한다.
- **포커스 링**: 버튼·입력·체크박스는 `ring-ring/50 ring-[3px]`, 카드·칩·페이저는 `ring-ring ring-[3px]`, 표·코드는 `ring-2`. **헤더 로고·`NavLink`에는 포커스 스타일이 없다**(브라우저 기본 outline이 `outline-ring/50`으로 옅게 표시될 가능성). `--ring`(라이트 oklch 0.6686)은 배경 대비가 낮을 수 있다 → 수치 측정.
- **이미지 alt**: 카드·상세 대표 이미지 `"{제목} 대표 이미지"`, 노션 본문 이미지는 `alt || caption || '본문 이미지'`(캡션 alt 동작) + `figcaption`. 대체 표시는 `role="img"`+`aria-label`.
- **아이콘**: 버튼 안 lucide 아이콘은 `aria-hidden="true"`, 테마 토글은 `sr-only` "테마 전환", 칩 해제 버튼 `aria-label="{조건} 필터 해제"`.
- **외부 링크**: 홈 GitHub·상세 외부 링크는 `sr-only (새 탭에서 열림)` 있음. **노션 본문 리치 텍스트 링크(`rich-text.tsx`)는 `target="_blank"`인데 안내 문구가 없다.**
- **동적 영역**: 목록 건수 `<p aria-live="polite">`, 에러 `role="alert"`, 로딩 `role="status"`, 이전/다음 없음은 `<span aria-disabled="true">`(역할 없는 요소), 칩·초기화 후 입력창으로 포커스 이동 구현됨.
- **다크모드**: `next-themes`(`attribute="class"`, `defaultTheme="system"`, `disableTransitionOnChange`), `<html suppressHydrationWarning>`. 초기 스크립트로 `class`·`color-scheme` 주입 예상 → 확인.
- **모션**: `transition-*`·`animate-pulse`·카드 이미지 `scale` hover가 있고 `prefers-reduced-motion` 대응은 없다.
- **터치 대상**: 헤더 `NavLink`는 `text-sm` 글자만(높이 약 20px), 아이콘 칩 해제는 `size-7`(28px), 체크박스는 `size-4`지만 라벨 `py-1.5`로 확장.

## 설계 메모 (구현 전 확인)

- **건너뛰기 링크**: `components/layout/skip-link.tsx`(서버 컴포넌트)를 만들어 `<body>` 첫 요소로 둔다. 평소 `sr-only`, 포커스 시 좌상단에 고정 표시(`focus:not-sr-only`, 높은 z-index, 배경·글자 대비 확보). 대상은 `<main id="main-content" tabIndex={-1}>`이며 `tabIndex=-1`은 포커스 이동용(포커스 링은 숨김: `outline-none`).
- **헤더 nav**: `aria-label="주 메뉴"` 부여. 로고·`NavLink`에 `focus-visible` 링과 세로 패딩(터치 대상 확대)을 준다. 시각 레이아웃은 유지한다.
- **포커스 링 색**: 대비를 측정해 3:1 미만이면 `--ring` 토큰(라이트)만 어둡게 조정한다. 컴포넌트별 `/50` 불투명도가 대비를 깎으면 같은 토큰 범위에서 해결하고 shadcn 컴포넌트는 손대지 않는다.
- **리치 텍스트 링크 안내**: 링크 안에 `sr-only (새 탭에서 열림)`을 추가한다(다른 외부 링크와 동일한 문구).
- **모션 감소**: `globals.css`에 `@media (prefers-reduced-motion: reduce)`로 전환·애니메이션·스무스 스크롤을 사실상 제거한다.
- **대비 측정 방식**: `getComputedStyle`의 색(oklch는 canvas로 sRGB 변환)과 실제 배경(반투명 합성 포함)으로 WCAG 상대 휘도 대비를 계산하는 스크립트를 `browser_evaluate`로 실행한다. 임시 스크립트는 저장소에 남기지 않는다. 대상: 본문·보조(muted) 텍스트, 상태 배지 6종, 언어·기술 배지, 활성 필터 칩, 이전/다음 `ProjectPager`(활성·비활성), `FallbackImage` 대체 표시, 필터 바 비활성 버튼, 기본/아웃라인 버튼, 링크, 포커스 링(UI 3:1), placeholder. 라이트·다크 각각.
- **노션 실데이터는 수정하지 않는다.** 긴 제목·표·코드 블록·이미지 없음 같은 경계 데이터는 실데이터 확인 후, 없으면 DOM 임시 주입(새로고침하면 사라짐)으로 확인한다.
- 범위 외: 스크린 리더 실제 음성 검증(접근성 트리 스냅샷으로 대체), Lighthouse 점수(Task 022), 사이트 소유자 자리표시 값 교체(Task 023 전 사용자 작업).

## 관련 파일

- [x] `src/components/layout/skip-link.tsx` (신규: 본문 바로가기)
- [x] `src/app/layout.tsx` (스킵 링크 삽입, `main` id·`tabIndex`)
- [x] `src/components/layout/header.tsx`, `src/components/layout/nav-link.tsx` (nav 레이블, 포커스 링, 터치 대상)
- [x] `src/components/notion/rich-text.tsx` (새 탭 안내 문구)
- [x] `src/app/globals.css` (`prefers-reduced-motion`, 필요 시 `--ring`·대비 토큰 조정)
- [x] `src/components/theme-toggle.tsx` (메뉴를 라디오 항목으로 바꿔 현재 선택 상태 노출, 아이콘 `aria-hidden`)
- [x] `src/components/notion/notion-blocks.tsx` (본문 제목 단계 건너뜀 방지)
- [x] `src/components/project/project-card.tsx`, `src/components/project/project-grid.tsx` (긴 무공백 제목 가로 넘침)
- [x] `src/components/project/featured-projects.tsx` (`전체 보기` 링크 터치 대상)
- [x] `src/components/ui/input.tsx` (다크 입력 배경 투명도: `--input` 상향 후 placeholder 대비 유지)

## 수락 기준

- [x] 모든 화면(홈·목록·상세·404·상세 404·에러)에 `header`·`main`·`footer` 각 1개, `nav`는 이름으로 구분, 중첩 `main` 없음
- [x] 화면마다 `h1`이 정확히 1개이고 제목 단계 건너뜀이 없다(노션 본문 데이터 의존 건은 기록)
- [x] 첫 Tab에서 "본문 바로가기"가 보이고 Enter 시 `main`으로 포커스가 이동한다
- [x] 키보드 포커스가 모든 상호작용 요소에서 보이고(링 대비 3:1 이상) 포커스 트랩이 없다
- [x] 모든 `img`에 의미 있는 `alt`(장식은 빈 alt/숨김), 아이콘 버튼에 이름, 장식 아이콘은 `aria-hidden`, 새 탭 링크에 안내 문구
- [x] 라이트·다크 모두 일반 텍스트 4.5:1·큰 텍스트/UI 경계 3:1 이상 (Phase 4 추가 컴포넌트 포함, 수치 기록)
- [x] 다크모드 새로고침 시 깜빡임 없음, 시스템 설정 연동, 테마 토글에 이름이 있다
- [x] 320/375/768/1024/1280/1440px에서 가로 스크롤 없음, 터치 대상 확인(기준 기록), `prefers-reduced-motion` 대응
- [x] 필터 건수 `aria-live`, 칩 해제 후 포커스 이동, 이전/다음 비활성 표현, 에러 `role="alert"` 확인
- [x] 콘솔 에러 0건
- [x] `npm run check-all` 통과
- [x] `npm run build` 통과

## 구현 단계

- [x] 1. 프로덕션 빌드로 현재 상태 측정(랜드마크·제목·접근성 트리·대비·가로 스크롤) 후 결함 목록 확정
- [x] 2. 건너뛰기 링크·`main` id 추가
- [x] 3. 헤더 nav 레이블·포커스 링·터치 대상 보강
- [x] 4. 리치 텍스트 링크 새 탭 안내 추가
- [x] 5. `prefers-reduced-motion` 대응, 대비·포커스 링 결함 수정
- [x] 6. `check-all`·`build` 실행
- [x] 7. Playwright MCP 재측정·키보드 시나리오 수행 및 결과 기록
- [x] 8. ROADMAP Task 021 갱신

## 테스트 체크리스트 (Playwright MCP)

> 프로덕션 빌드(`npm run start`, 임의 포트) 기준. 공개 프로젝트는 실데이터(3건)를 쓰며 노션 데이터는 수정하지 않는다.

**정상**

- [x] 키보드만으로 홈 → 목록(키워드·상태·언어·칩 해제·초기화) → 상세 → 이전/다음 → 외부 링크까지 조작, Shift+Tab 역방향 확인, 포커스 트랩 없음
- [x] `browser_snapshot`에서 랜드마크·폼 컨트롤 라벨·링크 이름·비활성 항목의 역할/이름 확인
- [x] 6개 화면 랜드마크·제목 계층 `browser_evaluate` 집계
- [x] 대비 수치 측정(라이트/다크, Phase 4 추가 컴포넌트 포함) 및 최저값 기록
- [x] 320/375/768/1024/1280/1440px 가로 스크롤 없음(`scrollWidth <= clientWidth`), 라이트/다크 스크린샷
- [x] 다크모드 새로고침: 초기 HTML의 `class`·`color-scheme`, 로딩 직후 배경색 샘플링
- [x] `browser_emulate_media`로 `prefers-color-scheme` 에뮬레이션(시스템 설정 연동), `prefers-reduced-motion`

**오류**

- [x] 에러 화면(`role="alert"`)·404·상세 404의 랜드마크·제목·포커스 이동 (에러는 노션 장애 모의 기동 또는 대체 확인)
- [x] 이미지 로드 실패 대체 표시의 이름·대비

**경계**

- [x] 긴 제목·긴 본문·표·코드 블록(실데이터 또는 임시 주입)에서 320px 가로 스크롤 없음
- [x] 400% 확대(약 320 CSS px 뷰포트에 해당)에서 콘텐츠 손실 없음
- [x] 이전/다음이 없는 경계 프로젝트의 비활성 표현
- [x] 필터 결과 0건(`EmptyState`)에서 건수 `aria-live` 안내

**공통**

- [x] 콘솔 에러 0건

## 테스트 결과

프로덕션 빌드(`npm run build` + `next start -p 3100`) + Playwright MCP. 대비는 `browser_evaluate`로 canvas 색 변환(oklch→sRGB)과 조상 배경 합성(반투명 포함)으로 WCAG 상대 휘도 대비를 계산했다(임시 init script, 저장소에 남기지 않음). 노션 실데이터는 수정하지 않았다. 점검 대상 공개 프로젝트 3건(실데이터에는 대표 이미지·본문 이미지가 없음). 장애 화면은 임시 잘못된 키(`ntn_invalid_test_key`)와 임의 64자 hex 시크릿으로 3101 포트에 `next start` 후 `tag: projects` 재검증으로 재현했고 서버는 종료했다.

### 영역별 결과

| 영역                                                             | 결과                                                                                                                                                                                                                                                                                                                                |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 랜드마크 (홈·목록·필터 적용 목록·0건·상세 3건·404·상세 404·에러) | 통과: banner·main·contentinfo 각 1개, 중첩 main 없음. nav는 "주 메뉴"(상세는 "프로젝트 이동" 추가). 수정: 헤더 nav에 이름 부여                                                                                                                                                                                                      |
| 제목 계층                                                        | 모든 화면 h1 1개. 홈 h1>h2>h3, 목록 h1>h2, 상세 h1>h2(본문)>h3.., 404·에러 h1. **수정**: 노션 본문이 H2부터 시작하면 h1→h3으로 건너뛰던 결함(실록)                                                                                                                                                                                  |
| 건너뛰기 링크                                                    | **추가**: 첫 Tab에 "본문 바로가기", Enter 시 `main#main-content`로 포커스, 다음 Tab이 본문 첫 요소                                                                                                                                                                                                                                  |
| 포커스 표시                                                      | **수정**: 헤더 로고·NavLink에 링 없음, 반투명 링 대비 부족. 전 상호작용 요소(링크·버튼·입력·체크박스·콤보박스·칩·표/코드 스크롤 영역)에서 링 확인, 포커스 트랩 없음                                                                                                                                                                 |
| alt·aria                                                         | 이미지 alt 규칙 코드 확인(캡션 → alt, 없으면 "본문 이미지"; 카드·대표 "{제목} 대표 이미지"), 실데이터에는 이미지가 없어 DOM에 `<img>` 0개. 아이콘은 `aria-hidden`, 아이콘 버튼 이름 확인. **수정**: 노션 본문 링크에 새 탭 안내 추가                                                                                                |
| 명도 대비                                                        | 통과(수정 후), 아래 수치 참고                                                                                                                                                                                                                                                                                                       |
| 다크모드                                                         | 통과: 초기 HTML 인라인 스크립트가 첫 프레임 전에 클래스·`color-scheme` 설정, 4개 조합(OS 라이트/다크 × 저장값 라이트/다크/시스템)에서 첫 8프레임이 모두 최종 테마. `prefers-color-scheme` 변경 시 즉시 반영. **수정**: 테마 메뉴에 현재 선택 상태(`menuitemradio` aria-checked) 노출                                                |
| 반응형                                                           | 통과(수정 후): 320/375/768/1024/1280/1440px × 홈·목록·필터 목록·상세 2건·404·상세 404 가로 스크롤 없음. **수정**: 긴 무공백 제목·요약 카드의 가로 넘침. 400% 확대(320x256 뷰포트) 홈 통과                                                                                                                                           |
| 터치 대상                                                        | 헤더 36~40px, 버튼 32~40px, 칩 해제 28px, 체크박스는 16px이지만 라벨 영역 포함. 모두 24px 이상(WCAG 2.2 최소). 44px 미만 항목은 모두 기록(AAA 권장), 본문 인라인 링크 1건(23px)은 문장 내 링크로 예외                                                                                                                               |
| 모션                                                             | **수정**: `prefers-reduced-motion: reduce`에서 transition 0.01ms·scroll-behavior auto 확인(일반은 0.15s)                                                                                                                                                                                                                            |
| 동적 영역                                                        | 통과: 건수 `aria-live`가 필터마다 갱신("조건에 맞는 프로젝트 1건"/"전체 프로젝트 3건"), 칩 해제·초기화 후 포커스가 키워드 입력창으로 이동, 초기화 버튼 `disabled`, 이전/다음 없음은 "이전 프로젝트 없음" 텍스트(접근성 트리), 에러 `role="alert"`, 홈 장애 시 대표 섹션 `role="alert"`, 새 탭 링크 안내(GitHub·외부 링크·노션 링크) |

### 키보드 시나리오 (Tab/Shift+Tab/Enter/Space만 사용)

홈: 건너뛰기 → 로고 → 홈 → 프로젝트 → 테마 → 프로젝트 보기 → GitHub → 이메일 → 전체 보기 → 카드 2개 → 브라우저 UI로 빠져나감(트랩 없음). 목록: 키워드 입력 → Enter 제출 → 상태 콤보박스(Enter로 열기, 방향키·Enter 선택) → 언어 체크박스(Space) → 칩 해제(Enter, 포커스 → 입력창) → 필터 초기화(Enter, 포커스 → 입력창) → 카드(Enter) → 상세 → 프로젝트 목록 → 외부 링크(새 탭 안내 이름) → 표 스크롤 영역 → 노션 본문 링크 → 다음 프로젝트. Shift+Tab 역순 동일, 이전 프로젝트가 없는 항목은 포커스 순서에서 제외. 테마 메뉴는 Enter로 열고 선택 후 버튼으로 포커스 복귀.

### 명도 대비 측정 수치

일반 텍스트 기준 4.5:1, 큰 텍스트 3:1, 비텍스트(UI) 3:1. 텍스트 전수 검사(화면별 모든 보이는 텍스트, 라이트/다크 × 홈·목록·필터 칩·0건·상세 3건·404·에러): **실패 0건**.

- 텍스트 최저값: 라이트 5.31(상태·언어·기술 배지, 활성 필터 칩, 검색 버튼 `secondary`), 다크 5.14(홈 "운영중" 상태 배지). 보조 텍스트(`muted-foreground`)는 라이트 6.17·다크 7.38(muted 배경 위).
- Phase 4 컴포넌트: 활성 필터 칩 라이트 5.31/다크 ≥5.4, 이전/다음 `ProjectPager` 라벨·제목 라이트 6.46~8.39/다크 7.63~11.63(없음 항목 포함 6.46/7.63), `FallbackImage`·대표 이미지 자리표시 아이콘 라이트 6.17/다크 7.38, 필터 바 비활성 "필터 초기화" 라이트 2.45/다크 2.96(비활성 컨트롤은 WCAG 1.4.3 대상 아님, 활성 시 ≥5.17), placeholder 라이트 7.23/다크 5.78.
- 비텍스트: 포커스 링(수정 후) 페이지 대비 라이트 5.07/다크 6.87, 카드 위 5.47/5.73. 입력·선택·체크박스 경계 라이트 3.73/다크 3.30. 카드·이전/다음 테두리(1.31/1.52)는 장식 경계라 대상 아님(항목 자체는 텍스트로 식별).

### 결함 발견 → 수정 → 재테스트

1. 건너뛰기 링크·`main` id 없음 → `SkipLink` 추가, `<main id="main-content" tabIndex={-1}>` → 키보드로 이동 확인.
2. 포커스 링 대비 부족(라이트 `--ring` 2.56:1, 컴포넌트의 `ring-ring/50` 합성 1.56:1), 헤더 로고·NavLink 링 없음 → `--ring` 라이트 명도 하향, `:focus-visible` 불투명 윤곽선(레이어 밖 규칙) 추가, 헤더 링크에 링 → 5.07:1 이상, 모든 요소 링 표시 확인.
3. 입력·선택·체크박스 경계 1.2~1.3:1(WCAG 1.4.11) → `--input` 토큰 조정(라이트 3.73, 다크 3.30). 다크에서 `dark:bg-input/30` 배경이 밝아져 placeholder가 4.498:1로 떨어지는 부작용을 재측정으로 발견 → `ui/input.tsx`를 `dark:bg-input/10`으로 낮춰 5.78:1.
4. 상세 본문 제목 h1→h3 건너뜀(실록, 노션 본문이 H2부터 시작) → 최상위 제목 최소 수준을 기준으로 단계를 당김(시각 스타일은 원래 수준 유지), 3개 상세 모두 건너뜀 없음.
5. 긴 무공백 제목·요약 카드가 그리드를 넓혀 가로 스크롤(320px에서 scrollWidth 2496) → `li min-w-0` + `break-words` → 320~1440px 모두 가로 스크롤 없음(홈 대표 카드 포함).
6. 노션 본문 링크에 새 탭 안내 없음 → `sr-only` 문구 추가(접근성 트리 이름 "…(새 탭에서 열림)").
7. 헤더 nav 이름 없음·터치 대상 작음 → `aria-label="주 메뉴"`, 링크에 `min-h-9`·패딩; `전체 보기` 링크 패딩 확장.
8. 테마 메뉴 현재 선택 상태 없음 → 라디오 항목화, `aria-checked` 확인.
9. `prefers-reduced-motion` 대응 없음 → 전역 미디어 쿼리 추가.

### 콘솔·검증

- 콘솔 에러: 정상 화면 0건. 404 응답 문서 자체의 "Failed to load resource 404"만 발생(Task 020과 동일, 정상 동작).
- `npm run check-all`, `npm run build` 통과(최종 코드 기준).

### 대체 검증·남은 미검증

- 실데이터에 이미지(대표·본문)·긴 제목·코드 블록이 없어 DOM 임시 주입(새로고침으로 사라짐)으로 긴 제목·긴 요약·긴 링크·넓은 표·긴 코드를 320px에서 확인. 이미지 alt 규칙과 `FallbackImage` 대체 표시(`role="img"` + `aria-label`)는 코드 확인과 같은 색 토큰 대비 측정으로 대체했고, 실제 이미지 로드·만료 시나리오는 Task 018에서 검증됨.
- 실제 스크린 리더 음성 출력과 브라우저 확대(Ctrl +) 자체는 미검증 → 접근성 트리 스냅샷·320x256 뷰포트로 대체.
- Lighthouse 접근성 점수는 Task 022에서 측정.
- 소유자 프로필은 자리표시 값(홍길동)이며 Task 023 전 사용자가 교체(대비·레이아웃 영향 없음).

## 변경 사항 요약

- 추가: `src/components/layout/skip-link.tsx`
- 수정: `src/app/layout.tsx`(스킵 링크, `main` id), `src/app/globals.css`(`--ring`·`--input` 토큰, `:focus-visible` 윤곽선, `prefers-reduced-motion`), `src/components/layout/header.tsx`·`nav-link.tsx`(nav 이름·포커스 링·터치 대상), `src/components/theme-toggle.tsx`(라디오 메뉴), `src/components/notion/notion-blocks.tsx`(제목 단계 정규화)·`rich-text.tsx`(새 탭 안내), `src/components/project/project-card.tsx`·`project-grid.tsx`(긴 텍스트)·`featured-projects.tsx`, `src/components/ui/input.tsx`(다크 배경 투명도), `docs/ROADMAP.md`
- 결정: 기능 로직은 건드리지 않고 스타일·마크업·속성 위주로 수정. 의존성 추가 없음. 반투명 `ring-ring/50`을 쓰는 shadcn 컴포넌트는 수정하지 않고 레이어 밖 `:focus-visible` 규칙으로 보강했다.
