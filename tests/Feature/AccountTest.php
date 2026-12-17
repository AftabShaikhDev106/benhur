<?php

namespace Tests\Feature;

use App\Models\Address;
use App\Models\Order;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AccountTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        $this->user = User::where('email', 'camille.laurent@example.com')->firstOrFail();
    }

    private function address(array $overrides = []): array
    {
        return array_merge([
            'fullName' => 'Camille Laurent', 'line1' => '22 Carmichael Road', 'line2' => '',
            'city' => 'Mumbai', 'state' => 'Maharashtra', 'postalCode' => '400026',
            'country' => 'India', 'phone' => '+91 98201 55148',
        ], $overrides);
    }

    public function test_overview_shows_the_clients_own_orders_and_default_address(): void
    {
        $orders = $this->user->orders()->count();
        $this->assertGreaterThan(0, $orders, 'seed should link legacy orders to Camille');

        $this->actingAs($this->user)->get('/account')->assertInertia(fn (Assert $page) => $page
            ->component('customer/AccountOverviewPage')
            ->where('orderCount', $orders)
            ->has('recentOrders', min(3, $orders))
            ->where('addressCount', $this->user->addresses()->count()));
    }

    public function test_order_history_and_detail_are_scoped_to_the_account(): void
    {
        $mine = $this->user->orders()->firstOrFail();
        $other = Order::where('user_id', '!=', $this->user->id)->orWhereNull('user_id')->firstOrFail();

        $this->actingAs($this->user)->get('/account/orders')->assertInertia(fn (Assert $page) => $page
            ->component('customer/AccountOrdersPage')
            ->has('orders', $this->user->orders()->count())
            ->where('orders.0.customerEmail', $this->user->email));

        $this->actingAs($this->user)->get("/account/orders/{$mine->order_number}")->assertInertia(fn (Assert $page) => $page
            ->component('customer/AccountOrderDetailPage')
            ->where('order.orderNumber', $mine->order_number)
            ->has('order.items'));

        // Numeric id still resolves (old links)
        $this->actingAs($this->user)->get("/account/orders/{$mine->id}")->assertInertia(fn (Assert $page) => $page
            ->where('order.orderNumber', $mine->order_number));

        // Someone else's order: not disclosed, by number or id
        $this->actingAs($this->user)->get("/account/orders/{$other->order_number}")->assertInertia(fn (Assert $page) => $page->where('order', null));
        $this->actingAs($this->user)->get("/account/orders/{$other->id}")->assertInertia(fn (Assert $page) => $page->where('order', null));
    }

    public function test_address_book_crud_keeps_exactly_one_default(): void
    {
        $this->user->addresses()->delete();
        $this->actingAs($this->user);

        $this->post('/account/addresses', $this->address())->assertSessionHas('success');
        $first = Address::where('user_id', $this->user->id)->sole();
        $this->assertTrue($first->is_default, 'first address becomes the default');

        $this->post('/account/addresses', $this->address(['line1' => '5 Altamount Road', 'isDefault' => true]));
        $second = Address::where('user_id', $this->user->id)->where('line1', '5 Altamount Road')->sole();
        $this->assertTrue($second->fresh()->is_default);
        $this->assertFalse($first->fresh()->is_default);

        $this->patch("/account/addresses/{$first->id}/default");
        $this->assertTrue($first->fresh()->is_default);
        $this->assertFalse($second->fresh()->is_default);

        $this->put("/account/addresses/{$second->id}", $this->address(['city' => 'Pune', 'postalCode' => '411001']));
        $this->assertSame('Pune', $second->fresh()->city);
        $this->assertTrue($first->fresh()->is_default, 'editing without isDefault keeps the current default');

        $this->delete("/account/addresses/{$first->id}");
        $this->assertTrue($second->fresh()->is_default, 'deleting the default promotes another');
        $this->assertSame(1, Address::where('user_id', $this->user->id)->where('is_default', true)->count());

        $this->get('/account/addresses')->assertInertia(fn (Assert $page) => $page
            ->component('customer/AccountAddressesPage')
            ->has('addresses', 1)
            ->where('addresses.0.city', 'Pune'));
    }

    public function test_addresses_are_validated(): void
    {
        $this->actingAs($this->user)->post('/account/addresses', $this->address(['postalCode' => '1234', 'phone' => 'x', 'city' => '']))
            ->assertSessionHasErrors(['phone', 'city']);
        $this->actingAs($this->user)->post('/account/addresses', $this->address(['postalCode' => '04002']))
            ->assertSessionHasErrors('postalCode');
        $this->actingAs($this->user)->post('/account/addresses', $this->address(['country' => 'France', 'postalCode' => '75008']))
            ->assertSessionHasNoErrors();
    }

    public function test_clients_cannot_touch_someone_elses_addresses(): void
    {
        $theirs = Address::create([
            'user_id' => User::factory()->create()->id, 'full_name' => 'X', 'line1' => '1 Rue', 'city' => 'Paris',
            'state' => 'IDF', 'postal_code' => '75001', 'country' => 'France', 'phone' => '0612345678', 'is_default' => true,
        ]);
        $this->actingAs($this->user);

        $this->put("/account/addresses/{$theirs->id}", $this->address())->assertNotFound();
        $this->delete("/account/addresses/{$theirs->id}")->assertNotFound();
        $this->patch("/account/addresses/{$theirs->id}/default")->assertNotFound();
        $this->assertDatabaseHas('addresses', ['id' => $theirs->id, 'line1' => '1 Rue']);
    }

    public function test_guests_cannot_reach_the_address_book(): void
    {
        $this->post('/account/addresses', $this->address())->assertRedirect('/login');
        $this->get('/account/addresses')->assertRedirect('/login');
    }
}
