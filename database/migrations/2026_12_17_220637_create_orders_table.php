<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('orders', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id')->nullable()->unique();
            $table->string('order_number', 32)->unique();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            // Customer snapshot at time of purchase.
            $table->string('customer_name');
            $table->string('customer_email')->index();
            $table->string('status', 16)->default('Pending')->index();
            $table->string('payment_status', 16)->default('unpaid')->index();
            $table->string('payment_provider', 32)->nullable();
            $table->string('payment_reference')->nullable()->index();
            $table->char('currency', 3)->default('INR');
            $table->decimal('subtotal', 12, 2);
            $table->decimal('discount_total', 12, 2)->default(0);
            $table->decimal('shipping_fee', 12, 2)->default(0);
            $table->decimal('tax', 12, 2)->default(0);
            $table->decimal('total', 12, 2);
            $table->jsonb('shipping_address');
            $table->text('gift_note')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();
            $table->index('created_at');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('orders');
    }
};
