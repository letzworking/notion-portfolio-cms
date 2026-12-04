/**
 * 동시 실행 수 제한 유틸리티
 * 노션 API는 평균 3 req/s로 제한되므로, 병렬 호출이 몰리는 곳(블록 재귀 조회 등)에서
 * 한 번에 실행되는 작업 수를 제한한다. 외부 의존성 없이 단독 검증할 수 있다.
 */

/**
 * 동시에 최대 `max`개까지만 실행하는 제한기를 만든다
 * @param max - 동시 실행 상한 (1 이상)
 * @returns 작업 함수를 받아 순서대로 실행해 주는 함수 (작업이 실패해도 대기열은 계속 진행)
 */
export function createLimiter(max: number) {
  if (!Number.isInteger(max) || max < 1) {
    throw new Error('동시 실행 상한은 1 이상의 정수여야 합니다')
  }

  let running = 0
  const queue: Array<() => void> = []

  const next = () => {
    running -= 1
    queue.shift()?.()
  }

  return function limit<T>(task: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const run = () => {
        running += 1
        // 작업이 Promise를 반환하기 전에 동기 예외를 던져도 슬롯이 반환되도록 거절된 Promise로 바꾼다
        // (그러지 않으면 `finally(next)`가 연결되지 않아 상한 슬롯이 영구히 줄어든다)
        let result: Promise<T>
        try {
          result = task()
        } catch (error) {
          result = Promise.reject(error)
        }
        result.then(resolve, reject).finally(next)
      }
      if (running < max) run()
      else queue.push(run)
    })
  }
}
