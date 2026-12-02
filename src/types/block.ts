/**
 * 노션 본문 블록의 내부 모델 (블록 렌더러 입력 타입)
 * 노션 원본 객체를 컴포넌트에 전달하지 않기 위해, 서비스 계층(Task 014)이
 * 노션 블록을 이 모델로 변환한다. 렌더러는 이 타입만 알면 된다.
 */

/** 리치 텍스트 조각 (굵게·기울임·코드·링크 주석) */
export interface RichTextSegment {
  text: string
  bold?: boolean
  italic?: boolean
  code?: boolean
  /** 링크 주소 (http·https·mailto만 링크로 렌더링한다) */
  href?: string
}

/** 리치 텍스트 = 조각의 배열 */
export type RichText = RichTextSegment[]

/** 모든 블록이 공통으로 갖는 필드 */
interface BlockBase {
  /** 렌더링 key (노션 block id) */
  id: string
}

/** 제목 (노션 heading_1~3) */
export interface HeadingBlock extends BlockBase {
  type: 'heading'
  level: 1 | 2 | 3
  text: RichText
}

/** 문단 */
export interface ParagraphBlock extends BlockBase {
  type: 'paragraph'
  text: RichText
}

/** 목록 항목 (하위 블록은 중첩 목록·문단 등) */
export interface ListItem {
  id: string
  text: RichText
  children?: Block[]
}

/**
 * 목록 (연속된 같은 종류의 노션 list_item을 변환 단계에서 하나로 묶는다)
 * ordered=true는 번호 목록, false는 글머리 기호 목록
 */
export interface ListBlock extends BlockBase {
  type: 'list'
  ordered: boolean
  items: ListItem[]
}

/** 코드 블록 */
export interface CodeBlock extends BlockBase {
  type: 'code'
  /** 언어 이름 (예: typescript). 없으면 빈 문자열 */
  language: string
  code: string
}

/** 이미지 (alt 필수: 노션 캡션을 alt로 활용) */
export interface ImageBlock extends BlockBase {
  type: 'image'
  url: string
  alt: string
  /** 화면에 표시할 캡션 (선택) */
  caption?: string
}

/** 인용 */
export interface QuoteBlock extends BlockBase {
  type: 'quote'
  text: RichText
  children?: Block[]
}

/** 콜아웃 (이모지 아이콘 + 본문) */
export interface CalloutBlock extends BlockBase {
  type: 'callout'
  /** 이모지 한 글자(선택) */
  icon?: string
  text: RichText
  children?: Block[]
}

/** 구분선 */
export interface DividerBlock extends BlockBase {
  type: 'divider'
}

/** 표 */
export interface TableBlock extends BlockBase {
  type: 'table'
  /** 첫 행을 제목 행으로 표시 */
  hasHeaderRow: boolean
  /** 첫 열을 제목 열로 표시 */
  hasHeaderColumn: boolean
  /** rows[행][열] = 셀 리치 텍스트 */
  rows: RichText[][]
}

/** 지원하지 않는 블록 (렌더링하지 않고 건너뛴다) */
export interface UnsupportedBlock extends BlockBase {
  type: 'unsupported'
  /** 원본 노션 블록 타입 (로그·디버깅용) */
  sourceType?: string
}

export type Block =
  | HeadingBlock
  | ParagraphBlock
  | ListBlock
  | CodeBlock
  | ImageBlock
  | QuoteBlock
  | CalloutBlock
  | DividerBlock
  | TableBlock
  | UnsupportedBlock
