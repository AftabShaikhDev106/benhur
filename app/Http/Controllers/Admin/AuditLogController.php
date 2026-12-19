<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/** Read-only atelier audit trail (settings, homepage, products, collections). */
class AuditLogController extends Controller
{
    public const PER_PAGE = 30;

    public const AREAS = ['settings', 'homepage', 'product', 'collection', 'policy'];

    public function index(Request $request): Response
    {
        $filters = $request->validate([
            'area' => ['nullable', Rule::in(self::AREAS)],
            'search' => ['nullable', 'string', 'max:100'],
        ]);

        $query = AuditLog::query();
        $query->when($filters['area'] ?? null, fn ($q, $area) => $q->where('action', 'like', $area.'.%'));
        if ($term = trim((string) ($filters['search'] ?? ''))) {
            $like = '%'.addcslashes(mb_strtolower($term), '%_\\').'%';
            $query->where(fn ($q) => $q->whereRaw('lower(subject_label) like ?', [$like])
                ->orWhereRaw('lower(actor_email) like ?', [$like]));
        }
        $page = $query->orderByDesc('created_at')->orderByDesc('id')->paginate(self::PER_PAGE)->withQueryString();

        return Inertia::render('admin/AdminAuditLogPage', [
            'entries' => collect($page->items())->map(fn (AuditLog $e) => [
                'id' => (string) $e->id,
                'action' => $e->action,
                'actorEmail' => $e->actor_email,
                'subjectType' => $e->subject_type,
                'subjectId' => $e->subject_id ? (string) $e->subject_id : null,
                'subjectLabel' => $e->subject_label,
                'changes' => (object) ($e->changes ?? []),
                'createdAt' => $e->created_at?->toISOString(),
            ])->all(),
            'pagination' => [
                'currentPage' => $page->currentPage(),
                'lastPage' => $page->lastPage(),
                'total' => $page->total(),
                'perPage' => $page->perPage(),
            ],
            'filters' => ['area' => $filters['area'] ?? '', 'search' => $filters['search'] ?? ''],
        ]);
    }
}
