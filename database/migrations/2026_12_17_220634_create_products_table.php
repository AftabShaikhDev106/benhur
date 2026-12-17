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
        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id')->nullable()->unique();
            // Single collection per product (verified Phase 1 relationship). Deleting a collection keeps its products.
            $table->foreignId('collection_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name');
            $table->string('slug')->unique();
            $table->string('sku')->unique(); // reference SKU; sellable SKUs live on variants
            $table->string('brand')->default('Maison Benhur');
            $table->string('short_description', 500)->default('');
            $table->text('full_description');
            $table->char('currency', 3)->default('INR');
            // Product-level promotional price (display). Variant price is what is charged.
            $table->decimal('sale_price', 12, 2)->nullable();
            $table->string('fragrance_family', 64);
            $table->string('audience', 32);
            $table->string('concentration', 64);
            $table->jsonb('top_notes')->default('[]');
            $table->jsonb('heart_notes')->default('[]');
            $table->jsonb('base_notes')->default('[]');
            $table->string('longevity', 64);
            $table->string('sillage', 32);
            $table->string('main_image')->default('');
            $table->jsonb('additional_images')->default('[]');
            $table->boolean('featured')->default(false);
            $table->boolean('bestseller')->default(false);
            $table->boolean('new_arrival')->default(false);
            $table->string('status', 16)->default('draft')->index();
            $table->timestamps();
            $table->softDeletes();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('products');
    }
};
