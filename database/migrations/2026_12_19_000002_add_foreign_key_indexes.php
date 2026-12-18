<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * PostgreSQL does not index foreign keys automatically. Measured on 60k
 * synthetic orders (TEST_RESULTS 2026-12-19): order-item and account-history
 * lookups were sequential scans. Also covers FK columns scanned when a parent
 * row is deleted (ON DELETE SET NULL / CASCADE).
 */
return new class extends Migration
{
    private const INDEXES = [
        'order_items' => [['order_id'], ['product_id'], ['product_variant_id']],
        'orders' => [['user_id', 'created_at']],
        'addresses' => [['user_id']],
        'products' => [['collection_id']],
        'cart_items' => [['product_variant_id']],
        'wishlist_items' => [['product_id']],
        'stock_movements' => [['order_id'], ['user_id']],
        'order_status_events' => [['user_id']],
        'audit_logs' => [['actor_id']],
    ];

    public function up(): void
    {
        foreach (self::INDEXES as $table => $indexes) {
            Schema::table($table, function (Blueprint $t) use ($indexes) {
                foreach ($indexes as $columns) {
                    $t->index($columns);
                }
            });
        }
    }

    public function down(): void
    {
        foreach (self::INDEXES as $table => $indexes) {
            Schema::table($table, function (Blueprint $t) use ($indexes) {
                foreach ($indexes as $columns) {
                    $t->dropIndex($columns);
                }
            });
        }
    }
};
