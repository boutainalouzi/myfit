<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('role', 20)->default('user')->after('password');
            $table->string('avatar_path')->nullable()->after('role');
            $table->string('bio', 500)->nullable()->after('avatar_path');
            $table->unsignedSmallInteger('height_cm')->nullable()->after('bio');
            $table->string('preferred_camera', 20)->default('user')->after('height_cm');
            $table->json('style_preferences')->nullable()->after('preferred_camera');
            $table->boolean('is_active')->default(true)->after('style_preferences');
            $table->timestamp('last_login_at')->nullable()->after('is_active');
            $table->softDeletes();

            $table->index('role');
            $table->index('is_active');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropIndex(['role']);
            $table->dropIndex(['is_active']);
            $table->dropSoftDeletes();
            $table->dropColumn([
                'role',
                'avatar_path',
                'bio',
                'height_cm',
                'preferred_camera',
                'style_preferences',
                'is_active',
                'last_login_at',
            ]);
        });
    }
};
