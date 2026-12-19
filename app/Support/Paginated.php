<?php

namespace App\Support;

use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\RedirectResponse;

/** The `pagination` prop shape the frontend Pagination component expects. */
final class Paginated
{
    /** @return array{currentPage: int, lastPage: int, total: int, perPage: int} */
    public static function meta(LengthAwarePaginator $page): array
    {
        return [
            'currentPage' => $page->currentPage(),
            'lastPage' => $page->lastPage(),
            'total' => $page->total(),
            'perPage' => $page->perPage(),
        ];
    }

    /** A redirect to the last page when ?page= points past it (e.g. a stale bookmark). */
    public static function beyondLast(LengthAwarePaginator $page): ?RedirectResponse
    {
        return $page->currentPage() > $page->lastPage() ? redirect($page->url($page->lastPage())) : null;
    }
}
