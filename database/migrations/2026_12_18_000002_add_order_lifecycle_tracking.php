<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Order lifecycle bookkeeping.
 * - stock_reserved: true when placing the order decremented stock (checkout
 *   orders). Imported Phase 1 orders never touched stock, so cancelling them
 *   must not add stock back.
 * - stock_released_at: set once when reserved stock is returned (cancel or
 *   reservation expiry) — makes restoration idempotent.
 * - order_status_events: append-only audit trail of status changes.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->boolean('stock_reserved')->default(false);
            $table->timestamp('stock_released_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
        });

        Schema::create('order_status_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->string('from_status', 16)->nullable();
            $table->string('to_status', 16);
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete(); // null = system
            $table->string('note', 500)->nullable();
            $table->timestamp('created_at')->useCurrent();
            $table->index(['order_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_status_events');
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn(['stock_reserved', 'stock_released_at', 'cancelled_at']);
        });
    }
};
