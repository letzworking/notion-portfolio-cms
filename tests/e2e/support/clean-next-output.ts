/**
 * E2E가 끝난 뒤 스텁 데이터가 박힌 빌드 산출물(`.next`)을 지운다.
 *
 * E2E는 앱을 스텁 데이터로 빌드하므로 `.next`에는 픽스처 페이지(정적 HTML)와 데이터 캐시
 * (`.next/cache/fetch-cache`)가 남는다. 그대로 두면 이후의 `npm run build`가 캐시를 재사용해
 * 실제 노션 대신 스텁 데이터로 페이지를 만들고, `npm run start`는 픽스처 페이지를 서빙한다.
 */

import { existsSync, rmSync } from 'node:fs'
import path from 'node:path'

/** 프로젝트 루트 기준 Next 빌드 산출물 폴더 */
export const NEXT_OUTPUT_DIRNAME = '.next'

/**
 * 프로젝트 루트의 `.next`를 지운다. 없으면 아무 일도 하지 않는다.
 * 윈도우에서 서버가 막 종료된 직후 파일 잠금이 풀리는 데 시간이 걸릴 수 있어 몇 번 재시도한다.
 * @returns 실제로 지웠으면 true, 원래 없었으면 false
 */
export function cleanNextOutput(rootDir: string): boolean {
  const target = path.join(rootDir, NEXT_OUTPUT_DIRNAME)
  if (!existsSync(target)) {
    return false
  }
  rmSync(target, {
    recursive: true,
    force: true,
    maxRetries: 5,
    retryDelay: 200,
  })
  return true
}
