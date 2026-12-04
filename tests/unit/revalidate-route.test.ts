/**
 * 재검증 API 라우트 핸들러 테스트 (F010)
 *
 * Task 019 회귀: 공개 해제로 캐시된 상세 404는 캐시 태그를 갖지 않아 `tag: projects` 재검증만으로는
 * 다시 공개해도 최대 300초간 404가 남았다. 그래서 목록 전체 재검증(`projects`)은 모든 상세 페이지도
 * `revalidatePath('/projects/[id]', 'page')`로 함께 갱신한다. 이 동작이 사라지면 같은 결함이 되살아난다.
 *
 * 요청 형식(401·400·405·429 규약)은 E2E `specs/normal/api/revalidate.spec.ts`가 실제 서버로 검증한다.
 * 여기서는 E2E(고정된 스텁 데이터)로는 볼 수 없는 "어떤 캐시 API를 어떤 인자로 호출했는가"만 확인한다.
 */

import { revalidatePath, revalidateTag } from 'next/cache'
import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { POST } from '@/app/api/revalidate/route'

/** setup.ts가 넣어 두는 가짜 시크릿 */
const SECRET = process.env.REVALIDATE_SECRET ?? ''
const HEX32 = '0123456789abcdef0123456789abcdef'

/** 테스트마다 다른 클라이언트 주소를 써서 요청 제한(분당 10회)을 서로 침범하지 않게 한다 */
let clientSeq = 0

/** 재검증 API에 POST 요청을 보낸다 */
function postRevalidate(
  body: unknown,
  options: { secret?: string } = {}
): Promise<Response> {
  clientSeq += 1
  const request = new NextRequest('http://localhost:3000/api/revalidate', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-revalidate-secret': options.secret ?? SECRET,
      'x-forwarded-for': `203.0.113.${clientSeq}`,
    },
    body: JSON.stringify(body),
  })
  return POST(request)
}

beforeEach(() => {
  vi.mocked(revalidateTag).mockClear()
  vi.mocked(revalidatePath).mockClear()
})

describe('재검증 라우트: 상세 404 캐시 회귀 (Task 019)', () => {
  it('tag: projects → 태그와 함께 모든 상세 페이지 경로도 재검증한다', async () => {
    const response = await postRevalidate({ tag: 'projects' })

    expect(response.status).toBe(200)
    expect(revalidateTag).toHaveBeenCalledTimes(1)
    expect(revalidateTag).toHaveBeenCalledWith('projects')
    expect(revalidatePath).toHaveBeenCalledTimes(1)
    expect(revalidatePath).toHaveBeenCalledWith('/projects/[id]', 'page')
  })

  it('tag: projects와 path를 함께 보내면 상세 전체와 요청한 경로를 모두 재검증한다', async () => {
    const response = await postRevalidate({
      tag: 'projects',
      path: '/projects',
    })

    expect(response.status).toBe(200)
    expect(revalidatePath).toHaveBeenCalledTimes(2)
    expect(revalidatePath).toHaveBeenCalledWith('/projects/[id]', 'page')
    expect(revalidatePath).toHaveBeenCalledWith('/projects')
  })

  it('프로젝트 하나의 태그(project:{id})는 상세 전체를 건드리지 않는다', async () => {
    const response = await postRevalidate({ tag: `project:${HEX32}` })

    expect(response.status).toBe(200)
    expect(revalidateTag).toHaveBeenCalledWith(`project:${HEX32}`)
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('path만 보내면 그 경로만 재검증하고 태그는 건드리지 않는다', async () => {
    const response = await postRevalidate({ path: `/projects/${HEX32}` })

    expect(response.status).toBe(200)
    expect(revalidatePath).toHaveBeenCalledTimes(1)
    expect(revalidatePath).toHaveBeenCalledWith(`/projects/${HEX32}`)
    expect(revalidateTag).not.toHaveBeenCalled()
  })

  it('인증에 실패하면 어떤 캐시도 무효화하지 않는다', async () => {
    const response = await postRevalidate(
      { tag: 'projects' },
      { secret: 'wrong-secret' }
    )

    expect(response.status).toBe(401)
    expect(revalidateTag).not.toHaveBeenCalled()
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('요청 형식이 잘못되면(허용 목록 밖 태그) 어떤 캐시도 무효화하지 않는다', async () => {
    const response = await postRevalidate({ tag: 'not-allowed' })

    expect(response.status).toBe(400)
    expect(revalidateTag).not.toHaveBeenCalled()
    expect(revalidatePath).not.toHaveBeenCalled()
  })
})
