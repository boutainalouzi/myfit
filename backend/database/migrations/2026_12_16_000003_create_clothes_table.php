<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('clothes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('category_id')->constrained('categories')->restrictOnDelete();
            $table->string('name', 140);
            $table->string('color', 50);
            $table->string('color_hex', 16)->nullable();
            $table->string('brand', 80)->nullable();
            $table->string('size', 30)->nullable();
            $table->text('notes')->nullable();
            $table->boolean('is_public_catalog')->default(false);
            $table->boolean('is_moderated_hidden')->default(false);
            $table->unsignedInteger('try_on_count')->default(0);
            $table->timestamp('last_worn_at')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['user_id', 'category_id']);
            $table->index(['user_id', 'color']);
            $table->index(['is_public_catalog', 'is_moderated_hidden']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('clothes');
    }
};
