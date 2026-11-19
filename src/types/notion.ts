/**
 * Notion API 응답 타입 정의
 * @notionhq/client SDK 공식 타입을 재사용하여 중복 방지
 */

import type {
  PageObjectResponse,
  DatabaseObjectResponse,
} from '@notionhq/client/build/src/api-endpoints'

/** Notion Page 타입 (SDK 재사용) */
export type NotionPage = PageObjectResponse

/** Notion Database 타입 (SDK 재사용) */
export type NotionDatabase = DatabaseObjectResponse
