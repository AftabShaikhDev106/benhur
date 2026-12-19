<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Rolling per-address cap on confirmation emails (anti-harassment; TD-049). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('newsletter_subscribers', function (Blueprint $table) {
            $table->unsignedSmallInteger('confirmations_in_window')->default(0);
            $table->timestamp('confirmation_window_started_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('newsletter_subscribers', function (Blueprint $table) {
            $table->dropColumn(['confirmations_in_window', 'confirmation_window_started_at']);
        });
    }
};
