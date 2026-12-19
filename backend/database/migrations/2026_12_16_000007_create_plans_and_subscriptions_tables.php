<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('plans', function (Blueprint $table) {
            $table->id();
            $table->string('code', 30)->unique(); // free, premium
            $table->string('name', 80);
            $table->decimal('price_usd', 8, 2)->default(0.00);
            $table->string('currency', 3)->default('USD');
            $table->string('billing_interval', 20)->default('month'); // none, month
            $table->string('paypal_product_id', 80)->nullable();
            $table->string('paypal_plan_id', 80)->nullable();
            $table->unsignedInteger('wardrobe_limit')->default(25);
            $table->unsignedInteger('outfit_limit')->default(5);
            $table->unsignedInteger('saved_looks_limit')->default(10);
            $table->unsignedInteger('monthly_photo_tryon_credits')->default(2);
            $table->boolean('allows_multi_item_outfits')->default(false);
            $table->json('features')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('subscriptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('plan_id')->constrained('plans')->restrictOnDelete();
            $table->string('provider', 30)->default('paypal'); // paypal, system
            $table->string('paypal_subscription_id', 100)->nullable()->unique();
            $table->string('paypal_plan_id', 100)->nullable();
            $table->string('status', 30)->default('approval_pending'); // active, approval_pending, cancelled, suspended, expired, payment_failed
            $table->text('approval_url')->nullable();
            $table->timestamp('current_period_start')->nullable();
            $table->timestamp('current_period_end')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->json('metadata')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('subscriptions');
        Schema::dropIfExists('plans');
    }
};
