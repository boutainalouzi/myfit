<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('favorites', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('clothing_id')->constrained('clothes')->cascadeOnDelete();
            $table->timestamps();

            $table->unique(['user_id', 'clothing_id']);
        });

        Schema::create('saved_looks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('outfit_id')->nullable()->constrained('outfits')->nullOnDelete();
            $table->string('title', 140);
            $table->string('source_type', 30)->default('live_mirror'); // live_mirror, photo_tryon, outfit_snapshot
            $table->string('disk', 20)->default('local');
            $table->string('image_path', 255);
            $table->string('mime_type', 80);
            $table->unsignedSmallInteger('width')->nullable();
            $table->unsignedSmallInteger('height')->nullable();
            $table->boolean('is_favorite')->default(false);
            $table->boolean('is_shared')->default(false);
            $table->string('share_token', 64)->nullable()->unique();
            $table->json('metadata')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['user_id', 'is_favorite']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('saved_looks');
        Schema::dropIfExists('favorites');
    }
};
