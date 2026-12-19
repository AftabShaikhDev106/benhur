<?php

namespace Tests\Feature;

use App\Actions\Checkout\PlaceOrder;
use App\Actions\Orders\ChangeOrderStatus;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\ProductVariant;
use App\Models\User;
use App\Services\ConsistencyCheck;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class ConsistencyCheckTest extends TestCase
{
    use RefreshDatabase;

    private User $customer;

    private ProductVariant $variant;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        $this->customer = User::where('email', 'camille.laurent@example.com')->firstOrFail();
        $this->variant = ProductVariant::whereHas('product', fn ($q) => $q->published())->orderBy('id')->firstOrFail();
        $this->variant->update(['stock' => 5, 'price' => '8000.00']);
    }

    private function placeOrder(): Order
    {
        CartItem::create(['user_id' => $this->customer->id, 'product_variant_id' => $this->variant->id, 'quantity' => 2]);
        $address = ['fullName' => 'C', 'line1' => '14 Marine Drive', 'city' => 'Mumbai', 'state' => 'MH', 'postalCode' => '400020', 'country' => 'India', 'phone' => '9820155148'];

        return app(PlaceOrder::class)->handle($this->customer, $address, null, '16000.00');
    }

    private function checks(): array
    {
        return array_column(app(ConsistencyCheck::class)->run(), 'check');
    }

    public function test_real_checkout_and_cancellation_are_consistent(): void
    {
        $order = $this->placeOrder();
        app(ChangeOrderStatus::class)->handle($order, 'Cancelled', null, 'test');
        $this->assertSame([], app(ConsistencyCheck::class)->run());
        $this->artisan('benhur:check-consistency')->expectsOutputToContain('No inconsistencies found')->assertExitCode(0);
    }

    public function test_each_planted_problem_is_reported_and_nothing_is_changed(): void
    {
        $order = $this->placeOrder();
        $item = $order->items()->first();

        DB::table('order_items')->where('id', $item->id)->update(['line_total' => 15999]);
        $this->assertSame(['line_totals', 'order_subtotals'], $this->checks());

        DB::table('order_items')->where('id', $item->id)->update(['line_total' => 16000]);
        DB::table('orders')->where('id', $order->id)->update(['total' => 16001]);
        $this->assertSame(['order_totals'], $this->checks());
        DB::table('orders')->where('id', $order->id)->update(['total' => 16000]);

        DB::table('orders')->where('id', $order->id)->update(['status' => 'Returned']);
        $this->assertSame(['unknown_statuses'], $this->checks());

        DB::table('orders')->where('id', $order->id)->update(['status' => 'Cancelled']);
        $this->assertSame(['unreleased_cancellations'], $this->checks());

        DB::table('orders')->where('id', $order->id)->update(['status' => 'Processing', 'stock_released_at' => now()]);
        $this->assertSame(['released_active_orders'], $this->checks());
        DB::table('orders')->where('id', $order->id)->update(['status' => 'Pending', 'stock_released_at' => null]);

        // Stock edited outside the ledgered paths (e.g. tinker).
        DB::table('product_variants')->where('id', $this->variant->id)->update(['stock' => 40]);
        $issues = app(ConsistencyCheck::class)->run();
        $this->assertSame(['ledger_drift'], array_column($issues, 'check'));
        $this->assertSame('stock 40, ledger says 3', $issues[0]['detail']);

        $empty = Order::create([
            'order_number' => 'MB-EMPTY-1', 'customer_name' => 'X', 'customer_email' => 'x@example.com',
            'subtotal' => 0, 'total' => 0, 'shipping_address' => ['city' => 'Pune'],
        ]);
        $this->assertContains('orders_without_lines', $this->checks());

        $this->artisan('benhur:check-consistency')
            ->expectsOutputToContain('MB-EMPTY-1')
            ->expectsOutputToContain('Nothing was changed')
            ->assertExitCode(1);
        $this->assertSame(40, $this->variant->fresh()->stock, 'read-only');
        $this->assertTrue($empty->fresh()->exists);
    }
}
