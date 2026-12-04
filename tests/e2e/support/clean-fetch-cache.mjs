// E2E 빌드 직전에 이전 시나리오의 데이터 캐시를 비운다.
//
// 앱은 노션 응답을 `unstable_cache`로 `.next/cache/fetch-cache`(디스크)에 저장한다.
// 시나리오마다 스텁 응답이 다르므로, 이 캐시가 남아 있으면 다음 시나리오의 빌드·기동에
// 이전 시나리오의 데이터가 섞여 들어간다. (빌드 산출물 자체는 `next build`가 새로 만든다)
// 개발 서버가 같은 `.next`를 쓰고 있으면 충돌하므로 E2E 전에는 개발 서버를 종료한다.
import { rmSync } from 'node:fs'

rmSync('.next/cache/fetch-cache', { recursive: true, force: true })
console.log(
  '[e2e] 이전 시나리오의 데이터 캐시(.next/cache/fetch-cache)를 비웠습니다'
)
