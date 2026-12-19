<?php

namespace App\Services;

use App\Models\Payment;
use App\Models\PaymentWebhook;
use App\Models\Plan;
use App\Models\Subscription;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;

class PayPalSubscriptionService
{
    public function isConfigured(): bool
    {
        return ! empty(config('services.paypal.client_id'))
            && ! empty(config('services.paypal.client_secret'));
    }

    public function getBaseUrl(): string
    {
        return rtrim((string) config('services.paypal.base_url', 'https://api-m.sandbox.paypal.com'), '/');
    }

    public function getAccessToken(): string
    {
        if (! $this->isConfigured()) {
            throw new RuntimeException('PayPal credentials are not configured on the server.');
        }

        $response = Http::asForm()
            ->withBasicAuth(config('services.paypal.client_id'), config('services.paypal.client_secret'))
            ->timeout(20)
            ->post($this->getBaseUrl().'/v1/oauth2/token', [
                'grant_type' => 'client_credentials',
            ]);

        if (! $response->successful()) {
            Log::error('PayPal OAuth token request failed', ['status' => $response->status(), 'body' => $response->json()]);
            throw new RuntimeException('Unable to authenticate with PayPal REST API.');
        }

        return (string) $response->json('access_token');
    }

    public function ensureBillingPlanId(Plan $plan): string
    {
        $envPlanId = config('services.paypal.plan_id');
        if (! empty($envPlanId)) {
            return (string) $envPlanId;
        }

        if (! empty($plan->paypal_plan_id)) {
            return (string) $plan->paypal_plan_id;
        }

        $token = $this->getAccessToken();
        $productId = $plan->paypal_product_id;

        if (empty($productId)) {
            $productResponse = Http::withToken($token)
                ->timeout(20)
                ->post($this->getBaseUrl().'/v1/catalogs/products', [
                    'name' => 'MYFIT AR Luxury Digital Wardrobe',
                    'description' => 'Monthly subscription for MYFIT AR Premium virtual dressing room and multi-item outfit studio.',
                    'type' => 'SERVICE',
                    'category' => 'SOFTWARE',
                ]);

            if (! $productResponse->successful()) {
                Log::error('PayPal product creation failed', ['body' => $productResponse->json()]);
                throw new RuntimeException('Failed to register MYFIT AR product with PayPal.');
            }

            $productId = (string) $productResponse->json('id');
            $plan->update(['paypal_product_id' => $productId]);
        }

        $planResponse = Http::withToken($token)
            ->timeout(20)
            ->post($this->getBaseUrl().'/v1/billing/plans', [
                'product_id' => $productId,
                'name' => 'MYFIT AR Premium Monthly',
                'description' => 'Full multi-item Outfit Builder, expanded wardrobe capacity, and 30 monthly Photo Try-On credits.',
                'status' => 'ACTIVE',
                'billing_cycles' => [
                    [
                        'frequency' => [
                            'interval_unit' => 'MONTH',
                            'interval_count' => 1,
                        ],
                        'tenure_type' => 'REGULAR',
                        'sequence' => 1,
                        'total_cycles' => 0,
                        'pricing_scheme' => [
                            'fixed_price' => [
                                'value' => number_format((float) $plan->price_usd, 2, '.', ''),
                                'currency_code' => $plan->currency,
                            ],
                        ],
                    ],
                ],
                'payment_preferences' => [
                    'auto_bill_outstanding' => true,
                    'setup_fee_failure_action' => 'CANCEL',
                    'payment_failure_threshold' => 2,
                ],
            ]);

        if (! $planResponse->successful()) {
            Log::error('PayPal billing plan creation failed', ['body' => $planResponse->json()]);
            throw new RuntimeException('Failed to create PayPal billing plan. Ensure recurring billing is supported on your PayPal merchant account.');
        }

        $paypalPlanId = (string) $planResponse->json('id');
        $plan->update(['paypal_plan_id' => $paypalPlanId]);

        return $paypalPlanId;
    }

    public function createSubscription(User $user, Plan $plan): Subscription
    {
        $paypalPlanId = $this->ensureBillingPlanId($plan);
        $token = $this->getAccessToken();
        $frontendUrl = rtrim((string) config('myfit.frontend_url', 'http://localhost:5173'), '/');

        $response = Http::withToken($token)
            ->timeout(20)
            ->post($this->getBaseUrl().'/v1/billing/subscriptions', [
                'plan_id' => $paypalPlanId,
                'custom_id' => (string) $user->id,
                'subscriber' => [
                    'name' => [
                        'given_name' => $user->name,
                    ],
                    'email_address' => $user->email,
                ],
                'application_context' => [
                    'brand_name' => 'MYFIT AR',
                    'locale' => 'en-US',
                    'shipping_preference' => 'NO_SHIPPING',
                    'user_action' => 'SUBSCRIBE_NOW',
                    'return_url' => "{$frontendUrl}/premium?paypal_return=1",
                    'cancel_url' => "{$frontendUrl}/premium?paypal_cancel=1",
                ],
            ]);

        if (! $response->successful()) {
            Log::error('PayPal subscription creation failed', ['user_id' => $user->id, 'body' => $response->json()]);
            throw new RuntimeException('PayPal rejected the subscription request. Recurring billing may be unsupported or misconfigured for this merchant account.');
        }

        $data = $response->json();
        $approvalLink = collect($data['links'] ?? [])->firstWhere('rel', 'approve')['href'] ?? null;

        return Subscription::create([
            'user_id' => $user->id,
            'plan_id' => $plan->id,
            'provider' => 'paypal',
            'paypal_subscription_id' => $data['id'],
            'paypal_plan_id' => $paypalPlanId,
            'status' => 'approval_pending',
            'approval_url' => $approvalLink,
            'metadata' => [
                'paypal_status' => $data['status'] ?? 'APPROVAL_PENDING',
                'created_via' => 'api',
            ],
        ]);
    }

    public function syncSubscriptionFromPayPal(Subscription $subscription): Subscription
    {
        if (empty($subscription->paypal_subscription_id)) {
            return $subscription;
        }

        $token = $this->getAccessToken();
        $response = Http::withToken($token)
            ->timeout(20)
            ->get($this->getBaseUrl().'/v1/billing/subscriptions/'.$subscription->paypal_subscription_id);

        if (! $response->successful()) {
            Log::warning('PayPal subscription status check failed', ['subscription_id' => $subscription->id, 'status' => $response->status()]);
            throw new RuntimeException('Could not verify subscription status with PayPal.');
        }

        $data = $response->json();
        $paypalStatus = strtoupper((string) ($data['status'] ?? ''));

        $mappedStatus = match ($paypalStatus) {
            'ACTIVE' => 'active',
            'CANCELLED' => 'cancelled',
            'SUSPENDED' => 'suspended',
            'EXPIRED' => 'expired',
            default => 'approval_pending',
        };

        $nextBilling = data_get($data, 'billing_info.next_billing_time');
        $startTime = data_get($data, 'start_time');

        $subscription->update([
            'status' => $mappedStatus,
            'current_period_start' => $startTime ? Carbon::parse($startTime) : $subscription->current_period_start,
            'current_period_end' => $nextBilling ? Carbon::parse($nextBilling) : ($mappedStatus === 'active' ? now()->addMonth() : $subscription->current_period_end),
            'cancelled_at' => $mappedStatus === 'cancelled' ? ($subscription->cancelled_at ?? now()) : null,
            'metadata' => array_merge($subscription->metadata ?? [], ['last_synced_paypal_status' => $paypalStatus]),
        ]);

        return $subscription->fresh('plan');
    }

    public function cancelSubscription(Subscription $subscription, string $reason = 'Cancelled by subscriber'): Subscription
    {
        if (! empty($subscription->paypal_subscription_id) && $this->isConfigured()) {
            $token = $this->getAccessToken();
            $response = Http::withToken($token)
                ->timeout(20)
                ->post($this->getBaseUrl().'/v1/billing/subscriptions/'.$subscription->paypal_subscription_id.'/cancel', [
                    'reason' => $reason,
                ]);

            if (! $response->successful() && $response->status() !== 422) {
                Log::error('PayPal cancel subscription failed', ['subscription_id' => $subscription->id, 'body' => $response->json()]);
                throw new RuntimeException('Failed to cancel subscription at PayPal.');
            }
        }

        $subscription->update([
            'status' => 'cancelled',
            'cancelled_at' => now(),
        ]);

        return $subscription->fresh('plan');
    }

    public function verifyWebhookSignature(array $headers, array $decodedEvent): bool
    {
        $webhookId = config('services.paypal.webhook_id');
        if (! $this->isConfigured() || empty($webhookId)) {
            return false;
        }

        $normalized = array_change_key_case($headers, CASE_LOWER);
        $required = ['paypal-auth-algo', 'paypal-cert-url', 'paypal-transmission-id', 'paypal-transmission-sig', 'paypal-transmission-time'];
        foreach ($required as $key) {
            if (empty($normalized[$key])) {
                return false;
            }
        }

        $getHeader = fn (string $key): string => is_array($normalized[$key]) ? (string) ($normalized[$key][0] ?? '') : (string) $normalized[$key];

        $token = $this->getAccessToken();
        $response = Http::withToken($token)
            ->timeout(20)
            ->post($this->getBaseUrl().'/v1/notifications/verify-webhook-signature', [
                'auth_algo' => $getHeader('paypal-auth-algo'),
                'cert_url' => $getHeader('paypal-cert-url'),
                'transmission_id' => $getHeader('paypal-transmission-id'),
                'transmission_sig' => $getHeader('paypal-transmission-sig'),
                'transmission_time' => $getHeader('paypal-transmission-time'),
                'webhook_id' => $webhookId,
                'webhook_event' => $decodedEvent,
            ]);

        if (! $response->successful()) {
            Log::warning('PayPal webhook verification request failed', ['status' => $response->status(), 'body' => $response->json()]);
            return false;
        }

        return strtoupper((string) $response->json('verification_status')) === 'SUCCESS';
    }

    public function handleWebhookEvent(array $headers, string $rawBody): array
    {
        $event = json_decode($rawBody, true);
        if (! is_array($event) || empty($event['id']) || empty($event['event_type'])) {
            return ['accepted' => false, 'status' => 400, 'message' => 'Invalid PayPal webhook payload.'];
        }

        $eventId = (string) $event['id'];
        $eventType = (string) $event['event_type'];
        $normalizedHeaders = array_change_key_case($headers, CASE_LOWER);
        $transmissionId = is_array($normalizedHeaders['paypal-transmission-id'] ?? null)
            ? ($normalizedHeaders['paypal-transmission-id'][0] ?? null)
            : ($normalizedHeaders['paypal-transmission-id'] ?? null);

        // Duplicate webhook protection
        if (PaymentWebhook::where('event_id', $eventId)->exists()) {
            return ['accepted' => true, 'status' => 200, 'message' => 'Duplicate webhook already processed.'];
        }

        $verified = $this->verifyWebhookSignature($headers, $event);
        if (! $verified) {
            PaymentWebhook::create([
                'provider' => 'paypal',
                'event_id' => $eventId,
                'event_type' => $eventType,
                'transmission_id' => $transmissionId,
                'verification_status' => 'failed',
                'processing_status' => 'ignored',
                'payload' => $event,
                'error_message' => 'PayPal signature verification failed.',
            ]);

            return ['accepted' => false, 'status' => 401, 'message' => 'Invalid webhook signature.'];
        }

        DB::transaction(function () use ($event, $eventId, $eventType, $transmissionId) {
            $resource = $event['resource'] ?? [];
            $paypalSubId = $resource['billing_agreement_id'] ?? $resource['id'] ?? null;

            $subscription = $paypalSubId
                ? Subscription::where('paypal_subscription_id', $paypalSubId)->first()
                : null;

            if ($subscription) {
                $this->applyWebhookToSubscription($subscription, $eventType, $resource);
            }

            PaymentWebhook::create([
                'provider' => 'paypal',
                'event_id' => $eventId,
                'event_type' => $eventType,
                'transmission_id' => $transmissionId,
                'verification_status' => 'verified',
                'processing_status' => $subscription ? 'processed' : 'ignored',
                'processed_at' => now(),
                'payload' => $event,
            ]);
        });

        return ['accepted' => true, 'status' => 200, 'message' => 'Webhook verified and processed.'];
    }

    private function applyWebhookToSubscription(Subscription $subscription, string $eventType, array $resource): void
    {
        switch ($eventType) {
            case 'BILLING.SUBSCRIPTION.ACTIVATED':
            case 'BILLING.SUBSCRIPTION.RE-ACTIVATED':
                $nextBilling = data_get($resource, 'billing_info.next_billing_time');
                $subscription->update([
                    'status' => 'active',
                    'current_period_start' => now(),
                    'current_period_end' => $nextBilling ? Carbon::parse($nextBilling) : now()->addMonth(),
                    'cancelled_at' => null,
                ]);
                break;

            case 'PAYMENT.SALE.COMPLETED':
                $txnId = (string) ($resource['id'] ?? '');
                $amount = (float) data_get($resource, 'amount.total', data_get($resource, 'amount.value', 0.99));
                $currency = (string) data_get($resource, 'amount.currency', data_get($resource, 'amount.currency_code', 'USD'));

                if ($txnId !== '' && ! Payment::where('provider_transaction_id', $txnId)->exists()) {
                    Payment::create([
                        'user_id' => $subscription->user_id,
                        'subscription_id' => $subscription->id,
                        'provider' => 'paypal',
                        'provider_transaction_id' => $txnId,
                        'amount' => $amount,
                        'currency' => $currency,
                        'status' => 'completed',
                        'paid_at' => now(),
                        'raw_summary' => ['event_type' => 'PAYMENT.SALE.COMPLETED'],
                    ]);
                }

                $subscription->update([
                    'status' => 'active',
                    'current_period_end' => now()->addMonth(),
                ]);
                break;

            case 'PAYMENT.SALE.DENIED':
            case 'BILLING.SUBSCRIPTION.PAYMENT.FAILED':
                $subscription->update(['status' => 'payment_failed']);
                break;

            case 'BILLING.SUBSCRIPTION.CANCELLED':
                $subscription->update([
                    'status' => 'cancelled',
                    'cancelled_at' => now(),
                ]);
                break;

            case 'BILLING.SUBSCRIPTION.SUSPENDED':
                $subscription->update(['status' => 'suspended']);
                break;

            case 'BILLING.SUBSCRIPTION.EXPIRED':
                $subscription->update(['status' => 'expired']);
                break;
        }
    }
}
