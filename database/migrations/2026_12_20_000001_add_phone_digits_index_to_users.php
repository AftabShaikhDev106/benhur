<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Phone-number sign-in compares digits only (LoginRequest::findUser), which
 * scanned every user (audit D4). An expression index on exactly that
 * expression lets PostgreSQL look the number up directly, with no extra
 * column to keep in sync. The query must keep using the same expression.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::statement("CREATE INDEX users_phone_digits_index ON users ((regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g')))");
    }

    public function down(): void
    {
        DB::statement('DROP INDEX IF EXISTS users_phone_digits_index');
    }
};
