import { RichTextView } from '@/components/notion/rich-text'
import type { TableBlock as TableBlockModel } from '@/types/block'

interface TableBlockProps {
  block: TableBlockModel
}

/**
 * 표 블록 (넓은 표는 컨테이너 안에서 가로 스크롤)
 * 정적인 표라 서버 컴포넌트로 직접 마크업한다 (shadcn Table은 클라이언트 컴포넌트).
 * @param block - 표 블록 모델
 */
export function TableBlockView({ block }: TableBlockProps) {
  const { rows, hasHeaderRow, hasHeaderColumn } = block
  if (rows.length === 0) return null

  const headerRow = hasHeaderRow ? rows[0] : null
  const bodyRows = hasHeaderRow ? rows.slice(1) : rows

  return (
    // 키보드 사용자가 가로 스크롤할 수 있도록 포커스 가능하게 둔다
    <div
      tabIndex={0}
      role="region"
      aria-label="표"
      className="focus-visible:ring-ring overflow-x-auto rounded-lg border outline-none focus-visible:ring-2"
    >
      <table className="w-full text-left text-sm">
        {headerRow && (
          <thead className="bg-muted">
            <tr>
              {headerRow.map((cell, col) => (
                <th
                  key={col}
                  scope="col"
                  className="border-b px-3 py-2 font-semibold"
                >
                  <RichTextView text={cell} />
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {bodyRows.map((row, rowIndex) => (
            <tr key={rowIndex} className="border-b last:border-b-0">
              {row.map((cell, col) =>
                hasHeaderColumn && col === 0 ? (
                  <th
                    key={col}
                    scope="row"
                    className="bg-muted/50 px-3 py-2 font-semibold"
                  >
                    <RichTextView text={cell} />
                  </th>
                ) : (
                  <td key={col} className="px-3 py-2 align-top">
                    <RichTextView text={cell} />
                  </td>
                )
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
