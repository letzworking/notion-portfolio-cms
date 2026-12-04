/**
 * 동시 실행 수 제한기 테스트
 * 노션 API 호출이 몰릴 때 동시에 실행되는 작업 수가 상한을 넘지 않는지 확인한다.
 */

import { describe, expect, it } from 'vitest'
import { createLimiter } from '@/lib/utils/concurrency'

/** 외부에서 완료 시점을 정할 수 있는 작업 */
interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
  reject: (reason: unknown) => void
}

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

/** 마이크로태스크·타이머가 한 바퀴 돌 시간을 준다 */
const flush = () => new Promise<void>(resolve => setTimeout(resolve, 0))

describe('createLimiter (입력 검증)', () => {
  it('1 이상의 정수만 허용한다', () => {
    for (const invalid of [0, -1, 1.5, Number.NaN, Infinity]) {
      expect(() => createLimiter(invalid), String(invalid)).toThrow(
        '동시 실행 상한은 1 이상의 정수여야 합니다'
      )
    }
    expect(() => createLimiter(1)).not.toThrow()
    expect(() => createLimiter(3)).not.toThrow()
  })
})

describe('createLimiter (동작)', () => {
  it('작업의 결과 값을 그대로 돌려준다', async () => {
    const limit = createLimiter(2)
    await expect(limit(async () => 'ok')).resolves.toBe('ok')
    await expect(limit(() => Promise.resolve(42))).resolves.toBe(42)
  })

  it('동시에 실행되는 작업 수가 상한을 넘지 않는다', async () => {
    const limit = createLimiter(2)
    let running = 0
    let peak = 0
    const gates = Array.from({ length: 6 }, () => createDeferred<void>())

    const results = gates.map((gate, index) =>
      limit(async () => {
        running += 1
        peak = Math.max(peak, running)
        await gate.promise
        running -= 1
        return index
      })
    )

    await flush()
    expect(running).toBe(2)

    // 한 번에 하나씩 끝내도 상한은 유지된다
    for (const gate of gates) {
      gate.resolve()
      await flush()
    }

    await expect(Promise.all(results)).resolves.toEqual([0, 1, 2, 3, 4, 5])
    expect(peak).toBe(2)
  })

  it('상한 경계: 상한 개수만큼은 바로 시작하고 N+1번째부터 대기한다', async () => {
    const limit = createLimiter(3)
    const started: number[] = []
    const gates = Array.from({ length: 4 }, () => createDeferred<void>())

    const results = gates.map((gate, index) =>
      limit(async () => {
        started.push(index)
        await gate.promise
      })
    )

    await flush()
    expect(started).toEqual([0, 1, 2])

    gates[0].resolve()
    await flush()
    expect(started).toEqual([0, 1, 2, 3])

    for (const gate of gates) gate.resolve()
    await Promise.all(results)
  })

  it('상한 1이면 제출한 순서대로 하나씩 실행한다', async () => {
    const limit = createLimiter(1)
    const order: string[] = []

    await Promise.all(
      ['a', 'b', 'c', 'd'].map(name =>
        limit(async () => {
          order.push(`${name}:start`)
          await flush()
          order.push(`${name}:end`)
        })
      )
    )

    expect(order).toEqual([
      'a:start',
      'a:end',
      'b:start',
      'b:end',
      'c:start',
      'c:end',
      'd:start',
      'd:end',
    ])
  })

  it('작업이 실패해도 해당 호출만 거절되고 대기열은 계속 진행한다', async () => {
    const limit = createLimiter(1)
    const failure = new Error('노션 500')

    const first = limit(async () => {
      throw failure
    })
    const second = limit(async () => 'second')
    const third = limit(async () => 'third')

    await expect(first).rejects.toBe(failure)
    await expect(second).resolves.toBe('second')
    await expect(third).resolves.toBe('third')
  })

  it('실패 후에도 상한 슬롯이 반환되어 이후 작업이 실행된다', async () => {
    const limit = createLimiter(2)
    await Promise.allSettled([
      limit(() => Promise.reject(new Error('a'))),
      limit(() => Promise.reject(new Error('b'))),
    ])

    // 슬롯이 새면 이후 작업이 영원히 대기해 테스트가 시간 초과로 실패한다
    await expect(limit(async () => 'after')).resolves.toBe('after')
    await expect(limit(async () => 'after2')).resolves.toBe('after2')
  })

  it('모든 작업이 정확히 한 번씩 실행된다', async () => {
    const limit = createLimiter(3)
    const calls: number[] = []

    await Promise.all(
      Array.from({ length: 20 }, (_, index) =>
        limit(async () => {
          calls.push(index)
          await flush()
        })
      )
    )

    expect(calls).toHaveLength(20)
    expect(new Set(calls).size).toBe(20)
  })

  it('제한기마다 독립적으로 동작한다', async () => {
    const limitA = createLimiter(1)
    const limitB = createLimiter(1)
    const gate = createDeferred<void>()
    let bRan = false

    const a = limitA(() => gate.promise)
    const b = limitB(async () => {
      bRan = true
    })

    await b
    expect(bRan).toBe(true)
    gate.resolve()
    await a
  })

  // 회귀 방지: 작업이 Promise를 반환하기 전에 동기 예외를 던져도 슬롯을 반환해야 한다.
  // 슬롯이 새면 상한 개수만큼 실패한 뒤 모든 노션 호출이 영원히 대기하므로, 시간 제한으로 빠르게 실패시킨다.
  describe('동기 예외를 던지는 작업', () => {
    /** 슬롯이 반환되지 않아 영원히 대기하는 경우를 빠르게 실패로 바꾼다 */
    const withTimeout = <T>(promise: Promise<T>, ms = 500) =>
      Promise.race([
        promise,
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error('시간 초과: 슬롯이 반환되지 않았습니다')),
            ms
          )
        ),
      ])

    it('호출자에게는 거절로 전달하고, 슬롯을 반환해 이후 작업이 실행된다', async () => {
      const limit = createLimiter(1)
      const failure = new Error('동기 예외')

      await expect(
        withTimeout(
          limit(() => {
            throw failure
          })
        )
      ).rejects.toBe(failure)

      await expect(withTimeout(limit(async () => 'after'))).resolves.toBe(
        'after'
      )
    })

    it('상한만큼 연속으로 던져도 제한기가 멈추지 않는다', async () => {
      const limit = createLimiter(2)

      for (let count = 0; count < 5; count++) {
        await expect(
          withTimeout(
            limit(() => {
              throw new Error(`동기 예외 ${count}`)
            })
          )
        ).rejects.toThrow(`동기 예외 ${count}`)
      }

      await expect(withTimeout(limit(async () => 'alive'))).resolves.toBe(
        'alive'
      )
    })

    it('대기열에 있던 작업이 던져도 그 뒤 작업이 이어서 실행된다', async () => {
      const limit = createLimiter(1)
      const gate = createDeferred<void>()

      const first = limit(() => gate.promise)
      const second = limit(() => {
        throw new Error('대기열 안의 동기 예외')
      })
      const third = limit(async () => 'third')

      gate.resolve()
      await first
      await expect(withTimeout(second)).rejects.toThrow('대기열 안의 동기 예외')
      await expect(withTimeout(third)).resolves.toBe('third')
    })
  })
})
