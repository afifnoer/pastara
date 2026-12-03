import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';

interface PaginationProps {
  currentPage: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  itemLabel?: string;
  resetAction?: { label: string; onClick: () => void };
}

function getPageNumbers(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: Array<number | 'ellipsis'> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) pages.push('ellipsis');
  for (let p = start; p <= end; p += 1) pages.push(p);
  if (end < total - 1) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

export function Pagination({
  currentPage,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [5, 10, 20],
  itemLabel = 'data',
  resetAction,
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIndex = Math.min(totalItems, safePage * pageSize);
  const pages = getPageNumbers(safePage, totalPages);

  return (
    <div className="flex flex-col gap-3 border-t border-[#E2E8F0] bg-[#FAFBFD] px-4 py-3 text-[13px] text-[#425466] sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
        <span>
          Menampilkan{' '}
          <strong className="font-semibold text-[#112B44]">
            {startIndex}–{endIndex}
          </strong>{' '}
          dari <strong className="font-semibold text-[#112B44]">{totalItems}</strong> {itemLabel}
        </span>

        {resetAction && (
          <button
            type="button"
            onClick={resetAction.onClick}
            className="border-0 bg-transparent p-0 font-semibold text-[#077A57] hover:text-[#065F46] hover:underline"
          >
            {resetAction.label}
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
        {onPageSizeChange && totalItems > pageSizeOptions[0] && (
          <label className="inline-flex items-center gap-2 text-[12.5px] text-[#64748B]">
            <span>Baris</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              aria-label="Jumlah baris per halaman"
              className="h-8 rounded-md border border-[#CBD5E1] bg-white px-2 font-mono text-[12.5px] font-semibold text-[#112B44] focus:border-[#112B44] focus:outline-none"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
        )}

        {totalPages > 1 && (
          <nav aria-label="Navigasi halaman" className="inline-flex items-center gap-1 tabular-nums">
            <button
              type="button"
              onClick={() => onPageChange(safePage - 1)}
              disabled={safePage <= 1}
              aria-label="Halaman sebelumnya"
              className="inline-flex h-8 min-w-[32px] items-center justify-center rounded-md border border-[#CBD5E1] bg-white px-2 text-[#112B44] transition-colors hover:bg-[#F1F5F9] disabled:opacity-45"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
            </button>

            {pages.map((p, idx) =>
              p === 'ellipsis' ? (
                <span key={`e-${idx}`} className="px-1.5 text-[#64748B]" aria-hidden="true">
                  …
                </span>
              ) : (
                <button
                  key={p}
                  type="button"
                  onClick={() => onPageChange(p)}
                  aria-current={p === safePage ? 'page' : undefined}
                  className={cn(
                    'inline-flex h-8 min-w-[32px] items-center justify-center rounded-md border px-2 font-mono text-[12.5px] font-semibold transition-colors',
                    p === safePage
                      ? 'border-[#112B44] bg-[#112B44] text-white'
                      : 'border-[#CBD5E1] bg-white text-[#425466] hover:bg-[#F1F5F9] hover:text-[#112B44]',
                  )}
                >
                  {p}
                </button>
              ),
            )}

            <button
              type="button"
              onClick={() => onPageChange(safePage + 1)}
              disabled={safePage >= totalPages}
              aria-label="Halaman berikutnya"
              className="inline-flex h-8 min-w-[32px] items-center justify-center rounded-md border border-[#CBD5E1] bg-white px-2 text-[#112B44] transition-colors hover:bg-[#F1F5F9] disabled:opacity-45"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
            </button>
          </nav>
        )}
      </div>
    </div>
  );
}
