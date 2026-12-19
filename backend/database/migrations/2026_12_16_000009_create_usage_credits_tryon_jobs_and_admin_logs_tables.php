<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('usage_credits', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('period_ym', 7);
            $table->unsignedInteger('photo_tryon_used')->default(0);
            $table->unsignedInteger('photo_tryon_limit')->default(2);
            $table->timestamp('last_tryon_at')->nullable();
            $table->timestamps();

            $table->unique(['user_id', 'period_ym']);
        });

        Schema::create('photo_tryon_jobs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('status', 30)->default('queued'); // queued, processing, completed, unavailable, failed
            $table->string('provider', 60)->default('none');
            $table->string('person_image_path', 255);
            $table->string('result_image_path', 255)->nullable();
            $table->json('clothing_ids');
            $table->string('error_code', 60)->nullable();
            $table->text('error_message')->nullable();
            $table->unsignedInteger('processing_ms')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'status']);
        });

        Schema::create('admin_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('admin_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('action', 100);
            $table->string('target_type', 80)->nullable();
            $table->unsignedBigInteger('target_id')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->json('details')->nullable();
            $table->timestamps();

            $table->index(['action', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('admin_logs');
        Schema::dropIfExists('photo_tryon_jobs');
        Schema::dropIfExists('usage_credits');
    }
};
