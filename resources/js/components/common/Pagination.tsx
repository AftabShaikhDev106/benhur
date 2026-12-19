import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ButtonLink } from '@/components/common/ButtonLink';

export interface PaginationMeta {
  currentPage: number;
  lastPage: number;
  total: number;
  perPage: number;
}

/**
 * Previous / next links for a Laravel-paginated list (App\Support\Paginated).
 * Real links, so pages are bookmarkable and work with back/forward.
 */
export function Pagination({ pagination, path, noun }: { pagination: PaginationMeta; path: string; noun: string }) {
  if (pagination.lastPage <= 1) return null;
  const href = (page: number) => (page <= 1 ? path : `${path}?page=${page}`);
  const { currentPage, lastPage, total } = pagination;

  return (
    <nav aria-label={`${noun} pages`} className="mt-6 flex flex-wrap items-center justify-between gap-3 font-sans text-xs text-ink-600">
      <span>
        Page {currentPage} of {lastPage} · {total} {noun}
      </span>
      <div className="flex gap-2">
        {currentPage > 1 && (
          <ButtonLink to={href(currentPage - 1)} variant="outline" size="sm" rel="prev">
            <ChevronLeft className="h-3.5 w-3.5" /> Previous
          </ButtonLink>
        )}
        {currentPage < lastPage && (
          <ButtonLink to={href(currentPage + 1)} variant="outline" size="sm" rel="next">
            Next <ChevronRight className="h-3.5 w-3.5" />
          </ButtonLink>
        )}
      </div>
    </nav>
  );
}
