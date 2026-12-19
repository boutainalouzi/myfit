<?php

namespace App\Services;

use App\Models\Plan;
use App\Models\UsageCredit;
use App\Models\User;
use Symfony\Component\HttpKernel\Exception\HttpException;

class PlanQuotaService
{
    public function getOrCreateMonthlyUsage(User $user, ?Plan $plan = null): UsageCredit
    {
        $plan ??= $user->currentPlan();
        $periodYm = now()->format('Y-m');

        $credit = UsageCredit::firstOrCreate(
            ['user_id' => $user->id, 'period_ym' => $periodYm],
            ['photo_tryon_used' => 0, 'photo_tryon_limit' => $plan->monthly_photo_tryon_credits]
        );

        if ($credit->photo_tryon_limit !== $plan->monthly_photo_tryon_credits) {
            $credit->update(['photo_tryon_limit' => $plan->monthly_photo_tryon_credits]);
        }

        return $credit;
    }

    public function getUsageSummary(User $user): array
    {
        $plan = $user->currentPlan();
        $credit = $this->getOrCreateMonthlyUsage($user, $plan);
        $subscription = $user->activeSubscription()->with('plan')->first();

        $wardrobeCount = $user->clothes()->count();
        $outfitCount = $user->outfits()->count();
        $savedLooksCount = $user->savedLooks()->count();

        return [
            'plan' => [
                'code' => $plan->code,
                'name' => $plan->name,
                'price_usd' => (float) $plan->price_usd,
                'currency' => $plan->currency,
                'billing_interval' => $plan->billing_interval,
                'allows_multi_item_outfits' => (bool) $plan->allows_multi_item_outfits,
                'max_items_per_outfit' => $plan->code === 'premium' ? 12 : 2,
                'features' => $plan->features ?? [],
            ],
            'subscription' => $subscription ? [
                'id' => $subscription->id,
                'status' => $subscription->status,
                'provider' => $subscription->provider,
                'paypal_subscription_id' => $subscription->paypal_subscription_id,
                'current_period_start' => $subscription->current_period_start?->toIso8601String(),
                'current_period_end' => $subscription->current_period_end?->toIso8601String(),
                'cancelled_at' => $subscription->cancelled_at?->toIso8601String(),
            ] : null,
            'usage' => [
                'wardrobe' => [
                    'used' => $wardrobeCount,
                    'limit' => $plan->wardrobe_limit,
                ],
                'outfits' => [
                    'used' => $outfitCount,
                    'limit' => $plan->outfit_limit,
                ],
                'saved_looks' => [
                    'used' => $savedLooksCount,
                    'limit' => $plan->saved_looks_limit,
                ],
                'photo_tryon' => [
                    'period' => $credit->period_ym,
                    'used' => $credit->photo_tryon_used,
                    'limit' => $credit->photo_tryon_limit,
                    'remaining' => max(0, $credit->photo_tryon_limit - $credit->photo_tryon_used),
                ],
            ],
        ];
    }

    public function ensureCanAddClothing(User $user): void
    {
        $plan = $user->currentPlan();
        if ($user->clothes()->count() >= $plan->wardrobe_limit) {
            throw new HttpException(403, "You have reached your {$plan->name} wardrobe limit ({$plan->wardrobe_limit} items). Upgrade to Premium to expand your wardrobe.");
        }
    }

    public function ensureCanCreateOutfit(User $user, int $itemCount, bool $creatingNew = true): void
    {
        $plan = $user->currentPlan();

        if ($creatingNew && $user->outfits()->count() >= $plan->outfit_limit) {
            throw new HttpException(403, "You have reached your {$plan->name} outfit limit ({$plan->outfit_limit} outfits). Upgrade to Premium for expanded outfit storage.");
        }

        $maxItems = $plan->allows_multi_item_outfits ? 12 : 2;
        if ($itemCount > $maxItems) {
            throw new HttpException(403, "The Free plan supports up to 2 garments per outfit. Upgrade to MYFIT AR Premium (\$0.99/month) to build full multi-item outfits with outerwear, shoes, bags, and accessories.");
        }
    }

    public function ensureCanSaveLook(User $user): void
    {
        $plan = $user->currentPlan();
        if ($user->savedLooks()->count() >= $plan->saved_looks_limit) {
            throw new HttpException(403, "You have reached your {$plan->name} saved looks limit ({$plan->saved_looks_limit} looks). Upgrade to Premium for expanded gallery storage.");
        }
    }

    public function ensureHasPhotoTryonCredits(User $user): UsageCredit
    {
        $credit = $this->getOrCreateMonthlyUsage($user);
        if ($credit->photo_tryon_used >= $credit->photo_tryon_limit) {
            throw new HttpException(403, 'You have used all monthly Photo Try-On credits for your current plan.');
        }

        return $credit;
    }
}
