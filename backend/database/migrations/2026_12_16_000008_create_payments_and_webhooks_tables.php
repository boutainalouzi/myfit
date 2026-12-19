<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('subscription_id')->nullable()->constrained('subscriptions')->nullOnDelete();
            $table->string('provider', 30)->default('paypal');
            $table->string('provider_transaction_id', 120)->nullable()->unique();
            $table->decimal('amount', 8, 2);
            $table->string('currency', 3)->default('USD');
            $table->string('status', 30)->default('pending'); // completed, pending, failed, refunded
            $table->timestamp('paid_at')->nullable();
            $table->json('raw_summary')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'status']);
        });

        Schema::create('payment_webhooks', function (Blueprint $table) {
            $table->id();
            $table->string('provider', 30)->default('paypal');
            $table->string('event_id', 120)->unique();
            $table->string('event_type', 100);
            $table->string('transmission_id', 120)->nullable();
            $table->string('verification_status', 30)->default('failed'); // verified, failed
            $table->string('processing_status', 30)->default('ignored'); // processed, ignored, failed
            $table->timestamp('processed_at')->nullable();
            $table->json('payload');
            $table->text('error_message')->nullable();
            $table->timestamps();

            $table->index(['provider', 'event_type']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payment_webhooks');
        Schema::dropIfExists('payments');
    }
};
