<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Plan;
use App\Models\Subscription;
use App\Services\PayPalSubscriptionService;
use App\Services\PlanQuotaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class SubscriptionController extends Controller
{
    public function __construct(
        private readonly PayPalSubscriptionService $paypal,
        private readonly PlanQuotaService $quota,
    ) {}

    public function plans(): JsonResponse
    {
        $plans = Plan::where('is_active', true)->orderBy('price_usd')->get();

        return response()->json([
            'plans' => $plans,
            'paypal' => [
                'configured' => $this->paypal->isConfigured(),
                'mode' => config('services.paypal.mode', 'sandbox'),
            ],
        ]);
    }

    public function current(Request $request): JsonResponse
    {
        $user = $request->user();
        $summary = $this->quota->getUsageSummary($user);
        $payments = $user->payments()->latest()->take(20)->get();

        return response()->json([
            'billing' => $summary,
            'payments' => $payments,
            'paypal_configured' => $this->paypal->isConfigured(),
            'paypal_mode' => config('services.paypal.mode', 'sandbox'),
        ]);
    }

    public function createPayPalSubscription(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user->hasActivePremium()) {
            return response()->json(['message' => 'You already have an active MYFIT AR Premium subscription.'], 422);
        }

        if (! $this->paypal->isConfigured()) {
            return response()->json([
                'message' => 'PayPal Sandbox/Live credentials are not configured on the server. Set PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET in backend/.env to initiate live PayPal checkout.',
                'code' => 'PAYPAL_UNCONFIGURED',
            ], 503);
        }

        $premiumPlan = Plan::where('code', 'premium')->where('is_active', true)->firstOrFail();

        try {
            $subscription = $this->paypal->createSubscription($user, $premiumPlan);

            return response()->json([
                'message' => 'PayPal subscription created. Complete approval on PayPal; Premium activates only after PayPal verification.',
                'subscription_id' => $subscription->id,
                'paypal_subscription_id' => $subscription->paypal_subscription_id,
                'status' => $subscription->status,
                'approval_url' => $subscription->approval_url,
            ], 201);
        } catch (\Throwable $e) {
            Log::error('PayPal subscription initiation error', ['user_id' => $user->id, 'error' => $e->getMessage()]);

            return response()->json([
                'message' => $e->getMessage(),
                'code' => 'PAYPAL_SUBSCRIPTION_ERROR',
            ], 502);
        }
    }

    public function verifyStatus(Request $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validate([
            'paypal_subscription_id' => ['nullable', 'string', 'max:100'],
        ]);

        $query = $user->subscriptions()->with('plan')->latest();
        if (! empty($validated['paypal_subscription_id'])) {
            $query->where('paypal_subscription_id', $validated['paypal_subscription_id']);
        }

        $subscription = $query->first();
        if (! $subscription) {
            return response()->json(['message' => 'No subscription record found.'], 404);
        }

        // Security rule: never trust frontend redirect parameters. Always verify server-to-server with PayPal.
        if (! empty($subscription->paypal_subscription_id) && $this->paypal->isConfigured()) {
            try {
                $subscription = $this->paypal->syncSubscriptionFromPayPal($subscription);
            } catch (\Throwable $e) {
                return response()->json([
                    'message' => $e->getMessage(),
                    'subscription' => $subscription,
                    'billing' => $this->quota->getUsageSummary($user),
                ], 502);
            }
        }

        return response()->json([
            'subscription' => $subscription,
            'billing' => $this->quota->getUsageSummary($user),
        ]);
    }

    public function cancel(Request $request): JsonResponse
    {
        $user = $request->user();
        $subscription = $user->activeSubscription()->first();

        if (! $subscription) {
            return response()->json(['message' => 'No active subscription to cancel.'], 404);
        }

        try {
            $updated = $this->paypal->cancelSubscription(
                $subscription,
                (string) $request->input('reason', 'User cancelled via MYFIT AR billing settings')
            );

            return response()->json([
                'message' => 'Your Premium subscription has been cancelled.',
                'subscription' => $updated,
                'billing' => $this->quota->getUsageSummary($user),
            ]);
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 502);
        }
    }

    public function webhook(Request $request): JsonResponse
    {
        $rawBody = $request->getContent();
        $result = $this->paypal->handleWebhookEvent($request->headers->all(), $rawBody);

        return response()->json([
            'message' => $result['message'],
        ], $result['status']);
    }
}
