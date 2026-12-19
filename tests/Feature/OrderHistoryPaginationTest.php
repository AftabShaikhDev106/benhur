<?php

namespace Tests\Feature;

use App\Http\Controllers\Account\OrderController;
use App\Http\Controllers\Admin\CustomerController;
use App\Models\Order;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** Audit D3: a client's order history and the atelier dossier are paginated; totals stay exact. */
class OrderHistoryPaginationTest extends TestCase
{
    use RefreshDatabase;

    private User $client;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        $this->client = User::where('email', 'camille.laurent@example.com')->firstOrFail();
        $template = Order::where('user_id', $this->client->id)->firstOrFail();
        $statuses = ['Pending', 'Processing', 'Dispatched', 'Delivered', 'Cancelled'];
        for ($i = 1; $i <= 30; $i++) {
            $copy = $template->replicate(['confirmation_sent_at', 'legacy_id']);
            $copy->order_number = sprintf('MB-TEST-%04d', $i);
            $copy->status = $statuses[$i % 5];
            $copy->total = 1000 * $i;
            $copy->created_at = now()->subDays(40 - $i);
            $copy->save();
        }
    }

    public function test_account_history_is_paginated_newest_first_and_scoped(): void
    {
        $total = $this->client->orders()->count();
        $this->assertGreaterThan(OrderController::PER_PAGE * 2, $total);

        $this->actingAs($this->client)->get('/account/orders')->assertInertia(fn (Assert $page) => $page
            ->has('orders', OrderController::PER_PAGE)
            ->where('orders.0.orderNumber', $this->client->orders()->orderByDesc('id')->first()->order_number)
            ->where('pagination.total', $total)
            ->where('pagination.lastPage', (int) ceil($total / OrderController::PER_PAGE)));

        $last = (int) ceil($total / OrderController::PER_PAGE);
        $this->get("/account/orders?page={$last}")->assertInertia(fn (Assert $page) => $page
            ->has('orders', $total - ($last - 1) * OrderController::PER_PAGE)
            ->where('orders', fn ($orders) => collect($orders)->every(fn ($o) => $o['customerEmail'] === $this->client->email)));

        // A page past the end (stale bookmark) goes to the last page.
        $this->get('/account/orders?page=999')->assertRedirect("/account/orders?page={$last}");
        $this->get("/account/orders?page={$last}")->assertOk();

        // Someone else's history never leaks onto any page.
        $other = User::factory()->create();
        $this->actingAs($other)->get('/account/orders?page=2')->assertRedirect('/account/orders?page=1');
        $this->get('/account/orders')->assertInertia(fn (Assert $page) => $page
            ->has('orders', 0)->where('pagination.total', 0));
    }

    public function test_dossier_paginates_orders_but_totals_cover_every_order(): void
    {
        $all = Order::where('user_id', $this->client->id)->get();
        $revenue = $all->whereIn('status', Order::REVENUE_STATUSES);
        $admin = User::where('role', 'admin')->firstOrFail();

        $this->actingAs($admin)->get("/admin/customers/{$this->client->id}")->assertInertia(fn (Assert $page) => $page
            ->has('orders', CustomerController::DOSSIER_ORDERS_PER_PAGE)
            ->where('pagination.total', $all->count())
            ->where('summary.orders', $all->count())
            ->where('summary.lifetimeValue', fn ($v) => abs($v - (float) $revenue->sum('total')) < 0.001)
            ->where('summary.averageOrderValue', fn ($v) => abs($v - (float) $revenue->avg('total')) < 0.001));

        $this->get("/admin/customers/{$this->client->id}?page=2")->assertInertia(fn (Assert $page) => $page
            ->where('pagination.currentPage', 2)
            ->has('orders', min(CustomerController::DOSSIER_ORDERS_PER_PAGE, $all->count() - CustomerController::DOSSIER_ORDERS_PER_PAGE)));
        $lastDossier = (int) ceil($all->count() / CustomerController::DOSSIER_ORDERS_PER_PAGE);
        $this->get("/admin/customers/{$this->client->id}?page=50")->assertRedirect("/admin/customers/{$this->client->id}?page={$lastDossier}");
    }
}
