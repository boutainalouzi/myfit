<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('clothing_images', function (Blueprint $table) {
            $table->id();
            $table->foreignId('clothing_id')->constrained('clothes')->cascadeOnDelete();
            $table->string('disk', 20)->default('local');
            $table->string('path', 255);
            $table->string('original_filename', 255)->nullable();
            $table->string('mime_type', 80);
            $table->unsignedInteger('size_bytes')->default(0);
            $table->unsignedSmallInteger('width')->nullable();
            $table->unsignedSmallInteger('height')->nullable();
            $table->boolean('has_transparency')->default(false);
            $table->boolean('is_primary')->default(true);
            $table->string('variant_color', 50)->nullable();
            $table->timestamps();

            $table->index(['clothing_id', 'is_primary']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('clothing_images');
    }
};
