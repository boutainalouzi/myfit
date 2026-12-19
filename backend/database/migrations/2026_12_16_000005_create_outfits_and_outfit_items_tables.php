<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('outfits', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('name', 120);
            $table->string('description', 500)->nullable();
            $table->string('occasion', 60)->nullable();
            $table->string('season', 40)->nullable();
            $table->boolean('is_favorite')->default(false);
            $table->timestamp('last_used_at')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['user_id', 'is_favorite']);
        });

        Schema::create('outfit_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('outfit_id')->constrained('outfits')->cascadeOnDelete();
            $table->foreignId('clothing_id')->constrained('clothes')->cascadeOnDelete();
            $table->string('slot', 30); // top, outerwear, bottom, dress, footwear, bag, accessory
            $table->unsignedSmallInteger('layer_order')->default(20);
            $table->string('variant_color', 50)->nullable();
            $table->json('transform_overrides')->nullable();
            $table->timestamps();

            $table->unique(['outfit_id', 'slot', 'clothing_id']);
            $table->index(['outfit_id', 'layer_order']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('outfit_items');
        Schema::dropIfExists('outfits');
    }
};
