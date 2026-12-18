<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\DashboardAnalytics;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Dashboard figures are aggregated in PostgreSQL by App\Services\DashboardAnalytics
 * for the selected range (`?range=`); the browser receives only the report,
 * not every order. Inventory alerts are derived from the admin catalogue prop.
 */
class DashboardController extends Controller
{
    public function __invoke(Request $request, DashboardAnalytics $analytics): Response
    {
        $range = $request->validate([
            'range' => ['nullable', Rule::in(DashboardAnalytics::RANGES)],
        ])['range'] ?? DashboardAnalytics::DEFAULT_RANGE;

        return Inertia::render('admin/AdminDashboardPage', [
            'dashboard' => fn () => $analytics->report($range),
        ]);
    }
}
