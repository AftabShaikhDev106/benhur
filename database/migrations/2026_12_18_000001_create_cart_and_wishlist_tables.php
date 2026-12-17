<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Bags and wishlists. Each row belongs to exactly one owner: a signed-in
 * client (`user_id`) or a guest (`guest_token`, a random id kept in the guest's
 * session). Guest rows are moved to the account on sign-in.
 *
 * Lines hold references only — prices and stock are always read live from
 * product_variants, never stored here.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('cart_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->cascadeOnDelete();
            $table->string('guest_token', 64)->nullable()->index();
            $table->foreignId('product_variant_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('quantity');
            $table->timestamps();
            $table->unique(['user_id', 'product_variant_id']);
            $table->unique(['guest_token', 'product_variant_id']);
        });
        DB::statement('ALTER TABLE cart_items ADD CONSTRAINT cart_items_quantity_positive CHECK (quantity > 0)');
        DB::statement('ALTER TABLE cart_items ADD CONSTRAINT cart_items_single_owner CHECK ((user_id IS NULL) <> (guest_token IS NULL))');

        Schema::create('wishlist_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->cascadeOnDelete();
            $table->string('guest_token', 64)->nullable()->index();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['user_id', 'product_id']);
            $table->unique(['guest_token', 'product_id']);
        });
        DB::statement('ALTER TABLE wishlist_items ADD CONSTRAINT wishlist_items_single_owner CHECK ((user_id IS NULL) <> (guest_token IS NULL))');
    }

    public function down(): void
    {
        Schema::dropIfExists('wishlist_items');
        Schema::dropIfExists('cart_items');
    }
};
