<?php

namespace Tests\Feature;

use App\Models\Plan;
use App\Models\Subscription;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class PayPalWebhookAndSubscriptionTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        config([
            'services.paypal.client_id' => 'test-client-id',
            'services.paypal.client_secret' => 'test-client-secret',
            'services.paypal.webhook_id' => 'WH-TEST-1234',
            'services.paypal.mode' => 'sandbox',
            'services.paypal.base_url' => 'https://api-m.sandbox.paypal.com',
        ]);
    }

    public function test_forged_webhook_is_rejected_and_verified_webhook_activates_and_records_payment(): void
    {
        $user = User::factory()->create();
        $premium = Plan::where('code', 'premium')->firstOrFail();

        $sub = Subscription::create([
            'user_id' => $user->id,
            'plan_id' => $premium->id,
            'provider' => 'paypal',
            'paypal_subscription_id' => 'I-SUB-1001',
            'status' => 'approval_pending',
        ]);

        Http::fake([
            'https://api-m.sandbox.paypal.com/v1/oauth2/token' => Http::response(['access_token' => 'tok_123'], 200),
            'https://api-m.sandbox.paypal.com/v1/notifications/verify-webhook-signature' => Http::sequence()
                ->push(['verification_status' => 'FAILURE'], 200)
                ->push(['verification_status' => 'SUCCESS'], 200)
                ->push(['verification_status' => 'SUCCESS'], 200)
                ->push(['verification_status' => 'SUCCESS'], 200),
        ]);

        $headers = [
            'PAYPAL-AUTH-ALGO' => 'SHA256withRSA',
            'PAYPAL-CERT-URL' => 'https://api.sandbox.paypal.com/cert',
            'PAYPAL-TRANSMISSION-ID' => 'tx-1',
            'PAYPAL-TRANSMISSION-SIG' => 'bad-sig',
            'PAYPAL-TRANSMISSION-TIME' => '2026-12-16T18:00:00Z',
        ];

        $this->withHeaders($headers)->postJson('/api/webhooks/paypal', [
            'id' => 'WH-EVT-FORGED',
            'event_type' => 'BILLING.SUBSCRIPTION.ACTIVATED',
            'resource' => ['id' => 'I-SUB-1001'],
        ])->assertUnauthorized();

        $this->assertFalse($user->fresh()->hasActivePremium());

        $this->withHeaders($headers)->postJson('/api/webhooks/paypal', [
            'id' => 'WH-EVT-ACTIVATE-1',
            'event_type' => 'BILLING.SUBSCRIPTION.ACTIVATED',
            'resource' => [
                'id' => 'I-SUB-1001',
                'billing_info' => ['next_billing_time' => now()->addMonth()->toIso8601String()],
            ],
        ])->assertOk();

        $this->assertTrue($user->fresh()->hasActivePremium());

        // Duplicate webhook is ignored idempotently
        $this->withHeaders($headers)->postJson('/api/webhooks/paypal', [
            'id' => 'WH-EVT-ACTIVATE-1',
            'event_type' => 'BILLING.SUBSCRIPTION.ACTIVATED',
            'resource' => ['id' => 'I-SUB-1001'],
        ])->assertOk()->assertJsonPath('message', 'Duplicate webhook already processed.');

        // Sale completed webhook records payment
        $this->withHeaders($headers)->postJson('/api/webhooks/paypal', [
            'id' => 'WH-EVT-SALE-1',
            'event_type' => 'PAYMENT.SALE.COMPLETED',
            'resource' => [
                'id' => 'SALE-9901',
                'billing_agreement_id' => 'I-SUB-1001',
                'amount' => ['total' => '0.99', 'currency' => 'USD'],
            ],
        ])->assertOk();

        $this->assertDatabaseHas('payments', [
            'user_id' => $user->id,
            'provider_transaction_id' => 'SALE-9901',
            'amount' => 0.99,
            'status' => 'completed',
        ]);

        // Cancellation webhook revokes active status
        $this->withHeaders($headers)->postJson('/api/webhooks/paypal', [
            'id' => 'WH-EVT-CANCEL-1',
            'event_type' => 'BILLING.SUBSCRIPTION.CANCELLED',
            'resource' => ['id' => 'I-SUB-1001'],
        ])->assertOk();

        $this->assertEquals('cancelled', $sub->fresh()->status);
        $this->assertFalse($user->fresh()->hasActivePremium());
    }
}
