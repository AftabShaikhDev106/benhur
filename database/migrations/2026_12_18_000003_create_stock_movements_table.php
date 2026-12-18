<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Inventory ledger: one append-only row per stock change, written in the same
 * transaction as the change itself (see App\Services\InventoryLedger).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('stock_movements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_variant_id')->constrained()->cascadeOnDelete();
            $table->integer('delta');
            $table->unsignedInteger('stock_after');
            $table->string('reason', 24); // sale | cancellation | adjustment | initial
            $table->foreignId('order_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('note', 255)->nullable();
            $table->timestamp('created_at')->useCurrent();
            $table->index(['product_variant_id', 'id']);
            $table->index('created_at');
        });
        DB::statement("ALTER TABLE stock_movements ADD CONSTRAINT stock_movements_reason CHECK (reason IN ('sale','cancellation','adjustment','initial'))");
        DB::statement('ALTER TABLE stock_movements ADD CONSTRAINT stock_movements_delta_nonzero CHECK (delta <> 0)');
    }

    public function down(): void
    {
        Schema::dropIfExists('stock_movements');
    }
};
