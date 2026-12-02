/**
 * 사이트·소유자 프로필 설정 (오픈 이슈 1 결정: 노션이 아닌 코드 상수로 고정)
 * 프로필을 바꾸려면 이 파일만 수정한다.
 *
 * TODO(소유자): 아래 값은 자리표시 값이다. 공개 전에 실제 이름·소개·연락처로 교체한다.
 */

export const SITE_CONFIG = {
  /** 사이트 이름 */
  siteName: 'AI 프로젝트 포트폴리오',
  /** 사이트 기본 설명 (메타 description 기본값) */
  siteDescription:
    '노션에서 관리하는 AI 프로젝트 포트폴리오 - 프로젝트 목록, 기술 스택, 상세 내용을 확인하세요.',
  owner: {
    /** 표시 이름 */
    name: '홍길동',
    /** 한 줄 직함 */
    role: 'AI 서비스 개발자',
    /** 한 줄 소개 */
    intro:
      '문제를 정의하고, 만들고, 운영한 AI 프로젝트의 기록을 노션으로 관리해 이곳에 공개합니다.',
    /** 연락용 이메일 */
    email: 'hello@example.com',
    /** GitHub 프로필 주소 */
    githubUrl: 'https://github.com/your-id',
  },
} as const
