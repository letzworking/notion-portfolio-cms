/**
 * Next.js 내부 제어 흐름 오류(동적 렌더링 전환·notFound·redirect 등)인지 확인
 * 서버 컴포넌트에서 `try/catch`로 오류를 처리할 때, 이런 오류는 삼키지 않고 다시 던져야 한다.
 * @param error - catch로 받은 값
 */
export function isNextControlError(error: unknown): boolean {
  const digest = (error as { digest?: unknown } | null)?.digest
  return (
    typeof digest === 'string' &&
    (digest.startsWith('NEXT_') || digest === 'DYNAMIC_SERVER_USAGE')
  )
}
