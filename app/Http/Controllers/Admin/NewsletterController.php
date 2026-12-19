<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\NewsletterSubscriber;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Read-only Private Salon list with CSV export for an external mailing tool. */
class NewsletterController extends Controller
{
    public const PER_PAGE = 25;

    public function index(Request $request): Response
    {
        $filters = $this->filters($request);
        $page = $this->query($filters)->paginate(self::PER_PAGE)->withQueryString();

        return Inertia::render('admin/AdminNewsletterPage', [
            'subscribers' => collect($page->items())->map(fn (NewsletterSubscriber $s) => [
                'id' => (string) $s->id,
                'email' => $s->email,
                'status' => $s->status,
                'source' => $s->source,
                'subscribedAt' => $s->subscribed_at?->toISOString(),
                'confirmedAt' => $s->confirmed_at?->toISOString(),
                'unsubscribedAt' => $s->unsubscribed_at?->toISOString(),
            ])->all(),
            'pagination' => [
                'currentPage' => $page->currentPage(),
                'lastPage' => $page->lastPage(),
                'total' => $page->total(),
                'perPage' => $page->perPage(),
            ],
            'filters' => [
                'search' => $filters['search'] ?? '',
                'status' => $filters['status'] ?? '',
            ],
            'statusCounts' => NewsletterSubscriber::query()->selectRaw('status, count(*) as c')->groupBy('status')
                ->pluck('c', 'status')->map(fn ($c) => (int) $c),
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        // chunkById needs an id-only order: under the listing's subscribed_at
        // order its id cursor would skip and repeat rows past the first chunk.
        // Only confirmed subscribers unless a status is chosen explicitly:
        // unconfirmed addresses must not reach a mailing tool by accident.
        $filters = $this->filters($request);
        $filters['status'] = ($filters['status'] ?? '') ?: NewsletterSubscriber::SUBSCRIBED;
        $query = $this->query($filters)->reorder();

        return response()->streamDownload(function () use ($query) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['email', 'status', 'source', 'confirmed_at', 'subscribed_at', 'unsubscribed_at']);
            $query->chunkById(500, function ($rows) use ($out) {
                foreach ($rows as $s) {
                    fputcsv($out, array_map([self::class, 'csvCell'], [
                        $s->email, $s->status, $s->source,
                        $s->confirmed_at?->toIso8601String() ?? '',
                        $s->subscribed_at?->toIso8601String() ?? '',
                        $s->unsubscribed_at?->toIso8601String() ?? '',
                    ]));
                }
            });
            fclose($out);
        }, 'maison-benhur-salon-'.now()->format('Y-m-d').'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    /** Neutralise spreadsheet formula injection (=, +, -, @, |, tab, CR at the start of a cell, after optional spaces). */
    public static function csvCell(?string $value): string
    {
        $value = (string) $value;

        return preg_match('/^\s*[=+\-@|\t\r]/', $value) ? "'".$value : $value;
    }

    private function filters(Request $request): array
    {
        return $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::in(NewsletterSubscriber::STATUSES)],
        ]);
    }

    private function query(array $filters): Builder
    {
        $query = NewsletterSubscriber::query();
        if ($term = trim((string) ($filters['search'] ?? ''))) {
            $query->whereRaw('lower(email) like ?', ['%'.addcslashes(mb_strtolower($term), '%_\\').'%']);
        }

        return $query->when($filters['status'] ?? null, fn ($q, $s) => $q->where('status', $s))
            ->orderByRaw('coalesce(confirmed_at, subscribed_at, created_at) desc')->orderByDesc('id');
    }
}
