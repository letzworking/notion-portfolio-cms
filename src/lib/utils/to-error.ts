/**
 * 알 수 없는 값을 Error 객체로 변환한다
 * `logger.error(message, context, error)`의 세 번째 인자는 Error여야 이름·메시지·스택이
 * 직렬화되어 기록되므로, catch 블록의 unknown 값을 넘기기 전에 변환한다.
 * @param value - catch에서 받은 값
 */
export function toError(value: unknown): Error {
  return value instanceof Error ? value : new Error(String(value))
}
