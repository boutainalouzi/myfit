<?php

namespace Tests\Feature;

use App\Models\Clothing;
use App\Models\Plan;
use App\Models\Subscription;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OutfitAndPlanQuotaTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_free_plan_limits_multi_item_outfits_and_premium_unlocks_full_builder(): void
    {
        $user = User::factory()->create();
        $catalog = Clothing::with('category')->where('is_public_catalog', true)->get();

        $top = $catalog->firstWhere('category.garment_group', 'top');
        $bottom = $catalog->firstWhere('category.garment_group', 'bottom');
        $outerwear = $catalog->firstWhere('category.garment_group', 'outerwear');
        $bag = $catalog->firstWhere('category.garment_group', 'bag');

        // 2 items allowed on Free plan
        $twoItem = $this->actingAs($user)->postJson('/api/outfits', [
            'name' => 'Minimalist Day',
            'items' => [
                ['clothing_id' => $top->id, 'slot' => 'top'],
                ['clothing_id' => $bottom->id, 'slot' => 'bottom'],
            ],
        ]);
        $twoItem->assertCreated();

        // 3+ items blocked on Free plan
        $threeItem = $this->actingAs($user)->postJson('/api/outfits', [
            'name' => 'Full Editorial Look',
            'items' => [
                ['clothing_id' => $top->id, 'slot' => 'top'],
                ['clothing_id' => $bottom->id, 'slot' => 'bottom'],
                ['clothing_id' => $outerwear->id, 'slot' => 'outerwear'],
            ],
        ]);
        $threeItem->assertForbidden();

        // Grant verified active Premium subscription
        $premium = Plan::where('code', 'premium')->firstOrFail();
        Subscription::create([
            'user_id' => $user->id,
            'plan_id' => $premium->id,
            'provider' => 'paypal',
            'paypal_subscription_id' => 'I-TEST-ACTIVE-99',
            'status' => 'active',
            'current_period_start' => now(),
            'current_period_end' => now()->addMonth(),
        ]);

        // Now 4-item outfit succeeds and can be duplicated
        $fourItem = $this->actingAs($user)->postJson('/api/outfits', [
            'name' => 'Parisian Evening Edit',
            'items' => [
                ['clothing_id' => $top->id, 'slot' => 'top'],
                ['clothing_id' => $bottom->id, 'slot' => 'bottom'],
                ['clothing_id' => $outerwear->id, 'slot' => 'outerwear'],
                ['clothing_id' => $bag->id, 'slot' => 'bag'],
            ],
        ]);
        $fourItem->assertCreated()->assertJsonCount(4, 'outfit.items');

        $outfitId = $fourItem->json('outfit.id');
        $this->actingAs($user)->postJson("/api/outfits/{$outfitId}/duplicate")
            ->assertCreated()
            ->assertJsonPath('outfit.name', 'Parisian Evening Edit (Copy)');
    }
}
