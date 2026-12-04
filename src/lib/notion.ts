import { Client } from '@notionhq/client'
import { env } from './env'
import { logger } from './logger'
import { NOTION_MAX_CONCURRENCY } from '@/lib/constants'
import { createLimiter } from '@/lib/utils/concurrency'
import { toError } from '@/lib/utils/to-error'

export const notion = new Client({
  auth: env.NOTION_API_KEY,
  notionVersion: '2025-09-03',
  // [테스트 전용] 값이 있을 때만 노션 대신 로컬 스텁 서버를 바라본다.
  // 없으면 옵션 자체를 넣지 않아 SDK 기본 주소(https://api.notion.com)를 쓴다 (운영 동작 불변).
  ...(env.NOTION_API_BASE_URL ? { baseUrl: env.NOTION_API_BASE_URL } : {}),
})

if (env.NOTION_API_BASE_URL) {
  // 스텁을 쓰는 프로세스임을 로그로 남겨, 실수로 운영 환경에 설정됐을 때 눈에 띄게 한다
  logger.warn('노션 API 대신 테스트용 스텁 서버를 사용합니다', {
    baseUrl: env.NOTION_API_BASE_URL,
  })
}

/** 노션 API 호출 동시성 제한기 (모든 노션 호출은 이것을 거친다) */
export const limitNotion = createLimiter(NOTION_MAX_CONCURRENCY)

export async function getNotionPage(pageId: string) {
  try {
    return await limitNotion(() => notion.pages.retrieve({ page_id: pageId }))
  } catch (error) {
    logger.error('Notion API 오류', { pageId }, toError(error))
    throw error
  }
}

/**
 * 데이터베이스의 data_source_id를 조회하고 캐싱합니다.
 * Notion API v5에서는 database_id 대신 data_source_id를 사용해야 합니다.
 */
let cachedDataSourceId: string | null = null

export async function getDataSourceId(): Promise<string> {
  // 이미 캐싱된 경우 바로 반환
  if (cachedDataSourceId) {
    return cachedDataSourceId
  }

  try {
    const response = await limitNotion(() =>
      notion.databases.retrieve({ database_id: env.NOTION_DATABASE_ID })
    )

    // v5에서 database는 data_sources 배열을 반환
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const dataSources = (response as any).data_sources

    if (!dataSources || dataSources.length === 0) {
      throw new Error('데이터베이스에 data source가 없습니다')
    }

    // 첫 번째 data_source 사용 (일반적인 케이스)
    const dataSourceId = dataSources[0].id
    cachedDataSourceId = dataSourceId
    logger.info('Data Source ID 캐싱 완료', {
      dataSourceId,
    })

    return dataSourceId
  } catch (error) {
    logger.error('Data Source ID 조회 실패', undefined, toError(error))
    throw error
  }
}
