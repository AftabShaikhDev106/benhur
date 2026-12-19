<?php

namespace App\Support;

use Illuminate\Contracts\Pagination\LengthAwarePaginator;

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
}
