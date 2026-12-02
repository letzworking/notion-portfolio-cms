/**
 * 본문 바로가기 링크 (키보드·스크린 리더 사용자가 반복되는 헤더를 건너뛰도록 한다)
 * 평소에는 화면 밖에 두고, 키보드 포커스를 받으면 좌상단에 표시한다.
 * 대상은 레이아웃의 `<main id="main-content">`이다.
 */
export function SkipLink() {
  return (
    <a
      href="#main-content"
      className="bg-background text-foreground focus:border-ring sr-only rounded-md border border-transparent px-4 py-2 text-sm font-medium focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:shadow-md"
    >
      본문 바로가기
    </a>
  )
}
