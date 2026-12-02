/**
 * 데이터 포맷 유틸리티
 * 날짜 데이터를 사용자 친화적인 형식으로 변환
 */

/**
 * 날짜를 한국어 형식으로 포맷
 * @param date ISO 8601 날짜 문자열 또는 Date 객체
 * @param format 포맷 타입 ('long' | 'short' | 'numeric')
 * @returns 포맷된 한국어 날짜 문자열
 *
 * @example
 * formatDate('2025-10-07') // "2025년 10월 7일"
 * formatDate('2025-10-07', 'short') // "2025. 10. 7."
 * formatDate('2025-10-07', 'numeric') // "2025-10-07"
 */
export function formatDate(
  date: string | Date,
  format: 'long' | 'short' | 'numeric' = 'long'
): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date

  // 유효하지 않은 날짜 처리
  if (isNaN(dateObj.getTime())) {
    return '-'
  }

  switch (format) {
    case 'long':
      return new Intl.DateTimeFormat('ko-KR', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }).format(dateObj)

    case 'short':
      return new Intl.DateTimeFormat('ko-KR', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(dateObj)

    case 'numeric':
      return dateObj.toISOString().split('T')[0]

    default:
      return dateObj.toLocaleDateString('ko-KR')
  }
}
