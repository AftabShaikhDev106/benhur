<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Services\CustomerDirectory;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Dashboard analytics now run on PostgreSQL records. The approved pure
 * analytics functions (resources/js/services/adminAnalyticsService.ts) are fed
 * real orders/customers instead of localStorage mocks. Moving aggregation into
 * SQL (step 12) becomes worthwhile once order volume grows.
 */
class DashboardController extends Controller
{
    public function __invoke(CustomerDirectory $customers): Response
    {
        return Inertia::render('admin/AdminDashboardPage', [
            'orders' => fn () => OrderResource::collection(
                Order::with('items')->orderByDesc('created_at')->orderByDesc('id')->get()
            )->resolve(),
            'customers' => fn () => $customers->all(),
        ]);
    }
}
