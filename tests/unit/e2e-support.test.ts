/**
 * E2E 지원 코드 테스트: 실행 설정 해석, 스텁 사전 점검 메시지, 빌드 산출물 정리
 */

import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createStubServer } from '@tests/e2e/notion-stub/server'
import {
  HIDDEN_TITLES,
  PROJECT_IDS,
  PROJECT_TITLES,
  PUBLIC_IDS_BY_RECENCY,
  UNKNOWN_ID,
} from '@tests/e2e/helpers/fixtures'
import {
  loadAllNotionPages,
  loadNotionPage,
  type NotionPageFixtureName,
} from '@tests/fixtures/notion'
import {
  cleanNextOutput,
  NEXT_OUTPUT_DIRNAME,
} from '@tests/e2e/support/clean-next-output'
import {
  E2E_DEFAULT_APP_PORT,
  E2E_NOTION_API_KEY,
  E2E_NOTION_DATABASE_ID,
  E2E_REVALIDATE_SECRET,
  resolveE2EConfig,
} from '@tests/e2e/support/e2e-config'
import {
  assertStubReachable,
  buildStubUnreachableMessage,
} from '@tests/e2e/support/preflight'

describe('resolveE2EConfig', () => {
  it('기본값: normal 시나리오, 앱 4000·스텁 4010, 로컬 IP 주소', () => {
    const config = resolveE2EConfig({})
    expect(config).toMatchObject({
      scenario: 'normal',
      appPort: E2E_DEFAULT_APP_PORT,
      appUrl: 'http://127.0.0.1:4000',
      stubPort: 4010,
      stubUrl: 'http://127.0.0.1:4010',
      useExternalServers: false,
    })
  })

  it('환경변수로 시나리오·포트·외부 서버 사용을 바꾼다', () => {
    const config = resolveE2EConfig({
      E2E_SCENARIO: 'notion-500',
      E2E_APP_PORT: '5000',
      E2E_STUB_PORT: '5010',
      E2E_EXTERNAL_SERVERS: '1',
    })
    expect(config.scenario).toBe('notion-500')
    expect(config.appUrl).toBe('http://127.0.0.1:5000')
    expect(config.stubUrl).toBe('http://127.0.0.1:5010')
    expect(config.useExternalServers).toBe(true)
  })

  it('빈 시나리오 값은 기본값(normal)으로 본다', () => {
    expect(resolveE2EConfig({ E2E_SCENARIO: '' }).scenario).toBe('normal')
  })

  it('잘못된 시나리오·포트·같은 포트는 원인을 알려 주는 오류', () => {
    expect(() => resolveE2EConfig({ E2E_SCENARIO: 'nope' })).toThrow(/nope/)
    expect(() => resolveE2EConfig({ E2E_APP_PORT: 'abc' })).toThrow(
      /E2E_APP_PORT/
    )
    expect(() => resolveE2EConfig({ E2E_STUB_PORT: '70000' })).toThrow(
      /E2E_STUB_PORT/
    )
    expect(() =>
      resolveE2EConfig({ E2E_APP_PORT: '4500', E2E_STUB_PORT: '4500' })
    ).toThrow(/서로 달라야/)
  })

  it('앱 환경변수: 스텁 주소와 가짜 값만 넘기고 env.ts 검증을 통과하는 형식이다', () => {
    const { appEnv, stubUrl, appUrl } = resolveE2EConfig({})

    expect(appEnv.NOTION_API_BASE_URL).toBe(stubUrl)
    expect(appEnv.NEXT_PUBLIC_BASE_URL).toBe(appUrl)
    expect(appEnv.NOTION_API_KEY).toBe(E2E_NOTION_API_KEY)
    expect(appEnv.NOTION_DATABASE_ID).toBe(E2E_NOTION_DATABASE_ID)
    expect(appEnv.REVALIDATE_SECRET).toBe(E2E_REVALIDATE_SECRET)

    expect(E2E_NOTION_API_KEY.startsWith('secret_')).toBe(true)
    expect(E2E_NOTION_DATABASE_ID).toHaveLength(32)
    expect(E2E_REVALIDATE_SECRET.length).toBeGreaterThanOrEqual(16)
  })

  it('보안: 개발자 PC의 실제 환경변수 값을 앱에 넘기지 않는다', () => {
    const config = resolveE2EConfig({
      NOTION_API_KEY: 'secret_REAL_TOKEN_FROM_DEVELOPER_PC',
      NOTION_DATABASE_ID: 'REAL_DATABASE_ID_00000000000000',
      REVALIDATE_SECRET: 'REAL_REVALIDATE_SECRET_VALUE_000',
    })
    expect(JSON.stringify(config.appEnv)).not.toContain('REAL')
  })
})

describe('assertStubReachable (스텁 미기동 시 명확한 메시지)', () => {
  it('스텁이 떠 있고 시나리오가 같으면 통과한다', async () => {
    const stub = await createStubServer({ scenario: 'empty' })
    try {
      await expect(
        assertStubReachable(stub.url, 'empty')
      ).resolves.toBeUndefined()
    } finally {
      await stub.close()
    }
  })

  it('스텁이 없으면 주소와 해결 방법을 알려 주는 한국어 메시지로 실패한다', async () => {
    const stub = await createStubServer({ scenario: 'normal' })
    const closedUrl = stub.url
    await stub.close()

    const error = await assertStubReachable(closedUrl, 'normal', 1000).catch(
      (e: unknown) => e
    )
    expect(error).toBeInstanceOf(Error)
    const message = (error as Error).message
    expect(message).toContain(closedUrl)
    expect(message).toContain('연결할 수 없습니다')
    expect(message).toContain('npm run test:e2e')
    expect(message).toContain('STUB_SCENARIO=normal')
    // 영문 네트워크 오류 원문이 아니라 안내 문구여야 한다
    expect(message).not.toMatch(/ECONNREFUSED|fetch failed/)
  })

  it('다른 시나리오로 떠 있으면 어긋난 값을 알려 준다', async () => {
    const stub = await createStubServer({ scenario: 'notion-500' })
    try {
      await expect(assertStubReachable(stub.url, 'normal')).rejects.toThrow(
        /기대 "normal", 실제 "notion-500"/
      )
    } finally {
      await stub.close()
    }
  })

  it('스텁이 아닌 서버가 응답하면 포트 충돌을 의심하게 안내한다', async () => {
    const { createServer } = await import('node:http')
    const other = createServer((_req, res) => {
      res.writeHead(404)
      res.end()
    })
    await new Promise<void>(resolve => other.listen(0, '127.0.0.1', resolve))
    const { port } = other.address() as { port: number }

    try {
      await expect(
        assertStubReachable(`http://127.0.0.1:${port}`, 'normal')
      ).rejects.toThrow(/스텁 서버로 응답하지 않습니다.*포트/)
    } finally {
      other.closeAllConnections()
      await new Promise(resolve => other.close(resolve))
    }
  })

  it('안내 메시지는 시나리오 이름을 명령에 반영한다', () => {
    expect(buildStubUnreachableMessage('http://127.0.0.1:1', 'slow')).toContain(
      'STUB_SCENARIO=slow'
    )
  })
})

describe('cleanNextOutput (E2E 후 스텁 데이터가 남은 .next 정리)', () => {
  const tempDirs: string[] = []

  /** 임시 프로젝트 루트를 만든다 (테스트가 끝나면 지운다) */
  function makeTempRoot(): string {
    const root = mkdtempSync(path.join(tmpdir(), 'cms-e2e-clean-'))
    tempDirs.push(root)
    return root
  }

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('대상은 프로젝트 루트의 .next 폴더다', () => {
    expect(NEXT_OUTPUT_DIRNAME).toBe('.next')
  })

  it('.next를 하위 캐시·서버 산출물까지 통째로 지우고 true를 돌려준다', () => {
    const root = makeTempRoot()
    const fetchCache = path.join(root, '.next', 'cache', 'fetch-cache')
    const serverApp = path.join(root, '.next', 'server', 'app')
    mkdirSync(fetchCache, { recursive: true })
    mkdirSync(serverApp, { recursive: true })
    writeFileSync(path.join(fetchCache, 'stub-data'), 'fixture')
    writeFileSync(path.join(serverApp, 'index.html'), '<html></html>')

    expect(cleanNextOutput(root)).toBe(true)
    expect(existsSync(path.join(root, '.next'))).toBe(false)
  })

  it('.next 밖의 파일과 폴더는 건드리지 않는다', () => {
    const root = makeTempRoot()
    mkdirSync(path.join(root, '.next'), { recursive: true })
    mkdirSync(path.join(root, 'src'), { recursive: true })
    writeFileSync(path.join(root, 'src', 'keep.ts'), 'export {}')
    writeFileSync(path.join(root, 'package.json'), '{}')
    // 이름이 비슷한 폴더도 지우면 안 된다
    mkdirSync(path.join(root, '.next-keep'), { recursive: true })

    cleanNextOutput(root)

    expect(existsSync(path.join(root, 'src', 'keep.ts'))).toBe(true)
    expect(existsSync(path.join(root, 'package.json'))).toBe(true)
    expect(existsSync(path.join(root, '.next-keep'))).toBe(true)
  })

  it('.next가 없으면 오류 없이 false를 돌려준다', () => {
    const root = makeTempRoot()

    expect(cleanNextOutput(root)).toBe(false)
  })

  it('두 번 연속 호출해도 안전하다', () => {
    const root = makeTempRoot()
    mkdirSync(path.join(root, '.next'), { recursive: true })

    expect(cleanNextOutput(root)).toBe(true)
    expect(cleanNextOutput(root)).toBe(false)
  })
})

describe('E2E 스펙 공용 픽스처 값 (tests/e2e/helpers/fixtures.ts)', () => {
  /** 헬퍼의 키 → 픽스처 이름 */
  const FIXTURE_BY_KEY: Record<
    keyof typeof PROJECT_IDS,
    NotionPageFixtureName
  > = {
    A: 'published-featured',
    B: 'published-file-image',
    C: 'published-no-cover',
    PRIVATE_AI: 'unpublished-ai',
    NOT_AI: 'published-not-ai',
    INJECTED: 'private-props-injected',
  }

  /** 픽스처 페이지의 제목 */
  function getFixtureTitle(name: NotionPageFixtureName): string {
    const page = loadNotionPage(name) as unknown as {
      properties: Record<string, { title: { plain_text: string }[] }>
    }
    return page.properties['프로젝트명'].title
      .map(part => part.plain_text)
      .join('')
  }

  it.each(Object.keys(FIXTURE_BY_KEY) as (keyof typeof PROJECT_IDS)[])(
    '%s: id와 제목이 픽스처와 같다',
    key => {
      const fixtureName = FIXTURE_BY_KEY[key]
      expect(loadNotionPage(fixtureName).id).toBe(PROJECT_IDS[key])
      expect(getFixtureTitle(fixtureName)).toBe(PROJECT_TITLES[key])
    }
  )

  it('숨겨야 할 제목은 비공개·AI 아님 페이지의 제목이다', () => {
    expect([...HIDDEN_TITLES]).toEqual([
      PROJECT_TITLES.PRIVATE_AI,
      PROJECT_TITLES.NOT_AI,
    ])
  })

  it('최근 수정 순서는 A, B, C다', () => {
    expect([...PUBLIC_IDS_BY_RECENCY]).toEqual([
      PROJECT_IDS.A,
      PROJECT_IDS.B,
      PROJECT_IDS.C,
    ])
  })

  it('없는 id는 어떤 픽스처 페이지와도 겹치지 않는다', () => {
    const ids = loadAllNotionPages().map(page => page.id)
    expect(ids).not.toContain(UNKNOWN_ID)
  })
})
