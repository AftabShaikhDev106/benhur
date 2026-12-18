<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AdminInsightsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    private function admin(): User
    {
        return User::where('role', 'admin')->firstOrFail();
    }

    public function test_dashboard_and_customers_are_admin_only(): void
    {
        $customer = User::where('role', 'customer')->firstOrFail();
        $this->get('/admin')->assertRedirect('/login?mode=admin');
        $this->get('/admin/customers')->assertRedirect('/login?mode=admin');
        $this->actingAs($customer)->get('/admin')->assertForbidden();
        $this->actingAs($customer)->get('/admin/customers')->assertForbidden();
    }

    public function test_dashboard_receives_an_aggregated_report_not_every_order(): void
    {
        $this->actingAs($this->admin())->get('/admin')->assertInertia(fn (Assert $page) => $page
            ->component('admin/AdminDashboardPage')
            ->missing('orders')->missing('customers')
            ->where('dashboard.range.key', '90d')
            ->has('dashboard.metrics.totalRevenue')
            ->has('dashboard.customerActivity.recentCustomers')
            ->where('dashboard.customerActivity.recentCustomers', fn ($list) => count($list) <= 5
                && collect($list)->every(fn ($c) => ! isset($c['password']) && ! isset($c['remember_token']))));
    }

    public function test_customer_lifetime_value_is_aggregated_from_their_orders_excluding_cancelled(): void
    {
        $client = User::factory()->create(['created_at' => now()->subYear()]);
        $make = fn (string $status, string $total) => Order::create([
            'order_number' => 'MB-TEST-'.uniqid(), 'user_id' => $client->id, 'customer_name' => 'T', 'customer_email' => $client->email,
            'status' => $status, 'payment_status' => 'unpaid', 'subtotal' => $total, 'total' => $total, 'shipping_address' => [],
        ]);
        $make('Delivered', '10000.00');
        $make('Pending', '2500.50');
        $make('Cancelled', '99999.00');
        // Another client's order and an admin never count.
        Order::create(['order_number' => 'MB-TEST-X', 'user_id' => User::factory()->create()->id, 'customer_name' => 'O', 'customer_email' => 'o@example.com',
            'status' => 'Delivered', 'payment_status' => 'unpaid', 'subtotal' => '5', 'total' => '5', 'shipping_address' => []]);

        $this->actingAs($this->admin())->get('/admin/customers')->assertInertia(fn (Assert $page) => $page
            ->component('admin/AdminCustomersPage')
            ->where('customers', function ($list) use ($client) {
                $row = collect($list)->firstWhere('id', (string) $client->id);

                return $row['totalOrders'] === 3
                    && abs($row['totalSpent'] - 12500.50) < 0.001
                    && ! collect($list)->contains(fn ($c) => $c['email'] === User::where('role', 'admin')->value('email'));
            }));
    }
}
