<?php

namespace App\Http\Controllers\Admin;

use App\Actions\Orders\ChangeOrderStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class OrderController extends Controller
{
    public const PER_PAGE = 20;

    public function index(Request $request): Response
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::in(Order::STATUSES)],
            'payment' => ['nullable', Rule::in(['unpaid', 'paid', 'legacy'])],
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date'],
            'sort' => ['nullable', Rule::in(['newest', 'oldest', 'total-desc', 'total-asc'])],
        ]);

        $query = Order::query()->withCount('items')->withSum('items as units', 'quantity');

        if ($term = trim((string) ($filters['search'] ?? ''))) {
            $like = '%'.addcslashes(mb_strtolower($term), '%_\\').'%';
            $query->where(fn ($q) => $q
                ->whereRaw('lower(order_number) like ?', [$like])
                ->orWhereRaw('lower(customer_name) like ?', [$like])
                ->orWhereRaw('lower(customer_email) like ?', [$like]));
        }
        $query->when($filters['status'] ?? null, fn ($q, $s) => $q->where('status', $s))
            ->when($filters['payment'] ?? null, fn ($q, $p) => $q->where('payment_status', $p))
            ->when($filters['from'] ?? null, fn ($q, $d) => $q->where('created_at', '>=', \Illuminate\Support\Carbon::parse($d)->startOfDay()))
            ->when($filters['to'] ?? null, fn ($q, $d) => $q->where('created_at', '<=', \Illuminate\Support\Carbon::parse($d)->endOfDay()));

        match ($filters['sort'] ?? 'newest') {
            'oldest' => $query->orderBy('created_at')->orderBy('id'),
            'total-desc' => $query->orderByDesc('total')->orderByDesc('id'),
            'total-asc' => $query->orderBy('total')->orderBy('id'),
            default => $query->orderByDesc('created_at')->orderByDesc('id'),
        };

        $page = $query->paginate(self::PER_PAGE)->withQueryString();

        return Inertia::render('admin/AdminOrdersPage', [
            'orders' => collect($page->items())->map(fn (Order $o) => [
                'id' => (string) $o->id,
                'orderNumber' => $o->order_number,
                'customerName' => $o->customer_name,
                'customerEmail' => $o->customer_email,
                'status' => $o->status,
                'paymentStatus' => $o->payment_status,
                'total' => (float) $o->total,
                'units' => (int) $o->units,
                'createdAt' => $o->created_at?->toISOString(),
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
                'payment' => $filters['payment'] ?? '',
                'from' => $filters['from'] ?? '',
                'to' => $filters['to'] ?? '',
                'sort' => $filters['sort'] ?? 'newest',
            ],
            'statusCounts' => Order::query()->selectRaw('status, count(*) as c')->groupBy('status')->pluck('c', 'status')
                ->map(fn ($c) => (int) $c),
        ]);
    }

    public function show(Order $order): Response
    {
        $order->load(['items', 'statusEvents.user', 'user']);

        return Inertia::render('admin/AdminOrderDetailPage', [
            'order' => (new OrderResource($order))->resolve() + [
                'stockReserved' => $order->stock_reserved,
                'stockReleasedAt' => $order->stock_released_at?->toISOString(),
                'cancelledAt' => $order->cancelled_at?->toISOString(),
                'paymentProvider' => $order->payment_provider,
                'paymentReference' => $order->payment_reference,
                'accountId' => $order->user_id ? (string) $order->user_id : null,
            ],
            'allowedTransitions' => $order->allowedTransitions(),
            'events' => $order->statusEvents->map(fn ($e) => [
                'id' => (string) $e->id,
                'from' => $e->from_status,
                'to' => $e->to_status,
                'by' => $e->user ? trim($e->user->first_name.' '.$e->user->last_name) : 'System',
                'note' => $e->note,
                'at' => $e->created_at?->toISOString(),
            ])->all(),
        ]);
    }

    public function updateStatus(Request $request, Order $order, ChangeOrderStatus $change): RedirectResponse
    {
        $data = $request->validate([
            'status' => ['required', Rule::in(Order::STATUSES)],
            'note' => ['nullable', 'string', 'max:500'],
        ]);
        $updated = $change->handle($order, $data['status'], $request->user(), $data['note'] ?? null);

        $message = "Order {$updated->order_number} marked {$updated->status}.";
        if ($updated->status === 'Cancelled') {
            $message .= $updated->stock_reserved ? ' Reserved stock has been returned to inventory.' : ' (Imported order — no stock to return.)';
        }

        return back()->with('success', $message);
    }
}
