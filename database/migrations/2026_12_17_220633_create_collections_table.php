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
        Schema::create('collections', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id')->nullable()->unique();
            $table->string('name');
            $table->string('slug')->unique();
            $table->string('subtitle')->default('');
            $table->text('description');
            $table->text('editorial_story')->default('');
            $table->string('hero_image')->default('');
            $table->string('accent_tone', 16)->default('#9E7B4F');
            $table->boolean('featured')->default(false);
            $table->integer('sort_order')->default(1);
            $table->string('status', 16)->default('draft')->index();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('collections');
    }
};
