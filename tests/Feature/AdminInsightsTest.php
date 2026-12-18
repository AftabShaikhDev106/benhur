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

    public function test_client_dossier_shows_profile_addresses_and_orders(): void
    {
        $client = User::where('email', 'camille.laurent@example.com')->firstOrFail();
        $orders = Order::where('user_id', $client->id)->count();
        $lifetime = (float) Order::where('user_id', $client->id)->whereIn('status', Order::REVENUE_STATUSES)->sum('total');

        $this->get("/admin/customers/{$client->id}")->assertRedirect('/login?mode=admin');
        $this->actingAs($client)->get("/admin/customers/{$client->id}")->assertForbidden();

        $this->actingAs($this->admin())->get("/admin/customers/{$client->id}")->assertInertia(fn (Assert $page) => $page
            ->component('admin/AdminCustomerDetailPage')
            ->where('customer.email', 'camille.laurent@example.com')
            ->missing('customer.password')
            ->has('orders', $orders)
            ->where('summary.orders', $orders)
            ->where('summary.lifetimeValue', fn ($v) => abs($v - $lifetime) < 0.001)
            ->has('addresses'));

        // Administrators are not clients; unknown ids are 404.
        $this->actingAs($this->admin())->get('/admin/customers/'.$this->admin()->id)->assertNotFound();
        $this->actingAs($this->admin())->get('/admin/customers/999999')->assertNotFound();
    }
}
