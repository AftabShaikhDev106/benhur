<?php

namespace App\Http\Controllers\Account;

use App\Http\Controllers\Controller;
use App\Http\Resources\AddressResource;
use App\Http\Resources\OrderResource;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class OverviewController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $user = $request->user();
        $default = $user->addresses()->first(); // ordered default-first

        return Inertia::render('customer/AccountOverviewPage', [
            'recentOrders' => OrderResource::collection($user->orders()->with('items')->limit(3)->get())->resolve(),
            'orderCount' => $user->orders()->count(),
            'addressCount' => $user->addresses()->count(),
            'defaultAddress' => $default ? (new AddressResource($default))->resolve() : null,
            'preferredLanguage' => $user->preferred_language,
        ]);
    }
}
