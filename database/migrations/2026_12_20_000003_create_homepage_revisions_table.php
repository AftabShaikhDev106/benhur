<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Published versions of the homepage document, so a publish can be undone. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('homepage_revisions', function (Blueprint $t) {
            $t->id();
            $t->jsonb('document');
            $t->foreignId('published_by')->nullable()->constrained('users')->nullOnDelete();
            $t->string('label', 80)->nullable(); // e.g. "Before revision history"
            $t->timestamp('published_at')->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('homepage_revisions');
    }
};
