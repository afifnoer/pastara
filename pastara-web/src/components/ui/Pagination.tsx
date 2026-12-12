import { ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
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
  pageSizeOptions = [5, 10, 20, 50],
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
            className="border-0 bg-transparent p-0 text-[13px] font-semibold text-[#077A57] hover:text-[#065F46] hover:underline"
          >
            {resetAction.label}
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
        {onPageSizeChange && (
          <label className="inline-flex items-center gap-2 text-[12.5px] font-medium text-[#64748B]">
            <span>Baris</span>
            <span className="relative inline-flex items-center">
              <select
                value={pageSize}
                onChange={(e) => onPageSizeChange(Number(e.target.value))}
                aria-label="Jumlah baris per halaman"
                className="pastara-select h-8 appearance-none rounded-md border border-[#CBD5E1] bg-white pr-7 pl-2.5 font-mono text-[12.5px] font-semibold text-[#112B44] shadow-2xs focus:border-[#112B44] focus:outline-none"
              >
                {pageSizeOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-[#64748B]"
                strokeWidth={1.85}
                aria-hidden="true"
              />
            </span>
          </label>
        )}

        <nav
          aria-label="Navigasi halaman"
          className="inline-flex items-center gap-1 tabular-nums"
        >
          <span className="mr-1.5 hidden font-mono text-[12px] text-[#64748B] xl:inline">
            Hal. {safePage}/{totalPages}
          </span>

          <button
            type="button"
            onClick={() => onPageChange(1)}
            disabled={safePage <= 1}
            aria-label="Halaman pertama"
            title="Halaman pertama"
            className="hidden h-8 min-w-[32px] items-center justify-center rounded-md border border-[#CBD5E1] bg-white px-1.5 text-[#112B44] shadow-2xs transition-colors hover:bg-[#F1F5F9] disabled:opacity-40 sm:inline-flex"
          >
            <ChevronsLeft className="h-3.5 w-3.5" strokeWidth={1.85} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onPageChange(safePage - 1)}
            disabled={safePage <= 1}
            aria-label="Halaman sebelumnya"
            title="Halaman sebelumnya"
            className="inline-flex h-8 min-w-[32px] items-center justify-center rounded-md border border-[#CBD5E1] bg-white px-1.5 text-[#112B44] shadow-2xs transition-colors hover:bg-[#F1F5F9] disabled:opacity-40"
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
                    ? 'border-[#112B44] bg-[#112B44] text-white shadow-2xs'
                    : 'border-[#CBD5E1] bg-white text-[#425466] shadow-2xs hover:bg-[#F1F5F9] hover:text-[#112B44]',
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
            title="Halaman berikutnya"
            className="inline-flex h-8 min-w-[32px] items-center justify-center rounded-md border border-[#CBD5E1] bg-white px-1.5 text-[#112B44] shadow-2xs transition-colors hover:bg-[#F1F5F9] disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onPageChange(totalPages)}
            disabled={safePage >= totalPages}
            aria-label="Halaman terakhir"
            title="Halaman terakhir"
            className="hidden h-8 min-w-[32px] items-center justify-center rounded-md border border-[#CBD5E1] bg-white px-1.5 text-[#112B44] shadow-2xs transition-colors hover:bg-[#F1F5F9] disabled:opacity-40 sm:inline-flex"
          >
            <ChevronsRight className="h-3.5 w-3.5" strokeWidth={1.85} aria-hidden="true" />
          </button>
        </nav>
      </div>
    </div>
  );
}
