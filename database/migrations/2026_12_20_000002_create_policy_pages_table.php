<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Customer-facing policy pages (audit C2): a fixed set the owner fills in from
 * the atelier. Created empty and unpublished — the wording is a legal/owner
 * decision, so none is invented here.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('policy_pages', function (Blueprint $t) {
            $t->id();
            $t->string('slug', 64)->unique();
            $t->string('title', 120);
            $t->text('body')->default('');
            $t->timestamp('published_at')->nullable();
            $t->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
        });

        $now = now();
        DB::table('policy_pages')->insert(array_map(fn ($slug, $title) => [
            'slug' => $slug, 'title' => $title, 'body' => '', 'created_at' => $now, 'updated_at' => $now,
        ], array_keys(self::PAGES), self::PAGES));
    }

    public function down(): void
    {
        Schema::dropIfExists('policy_pages');
    }

    private const PAGES = [
        'terms-of-sale' => 'Terms of Sale',
        'privacy-policy' => 'Privacy Policy',
        'shipping' => 'Shipping & Delivery',
        'returns-and-refunds' => 'Returns & Refunds',
        'contact' => 'Contact & Grievance Officer',
    ];
};
