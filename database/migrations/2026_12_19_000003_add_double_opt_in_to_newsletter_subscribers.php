<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Double opt-in (owner decision, 2026-12-19): a subscription is active only
 * after the address owner confirms through a signed, single-use, time-limited
 * link. The token is stored hashed; it is cleared when used or replaced.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('newsletter_subscribers', function (Blueprint $table) {
            $table->string('confirmation_token_hash', 64)->nullable();
            $table->timestamp('confirmation_sent_at')->nullable();
            $table->timestamp('confirmed_at')->nullable();
            $table->index('status');
        });
        // New rows start unconfirmed.
        DB::statement("ALTER TABLE newsletter_subscribers ALTER COLUMN status SET DEFAULT 'pending'");
        DB::statement("ALTER TABLE newsletter_subscribers ADD CONSTRAINT newsletter_subscribers_status CHECK (status IN ('pending','subscribed','unsubscribed'))");
    }

    public function down(): void
    {
        DB::statement('ALTER TABLE newsletter_subscribers DROP CONSTRAINT IF EXISTS newsletter_subscribers_status');
        DB::statement("ALTER TABLE newsletter_subscribers ALTER COLUMN status SET DEFAULT 'subscribed'");
        Schema::table('newsletter_subscribers', function (Blueprint $table) {
            $table->dropIndex(['status']);
            $table->dropColumn(['confirmation_token_hash', 'confirmation_sent_at', 'confirmed_at']);
        });
    }
};
