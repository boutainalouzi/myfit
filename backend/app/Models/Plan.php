<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Plan extends Model
{
    protected $fillable = [
        'code',
        'name',
        'price_usd',
        'currency',
        'billing_interval',
        'paypal_product_id',
        'paypal_plan_id',
        'wardrobe_limit',
        'outfit_limit',
        'saved_looks_limit',
        'monthly_photo_tryon_credits',
        'allows_multi_item_outfits',
        'features',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'price_usd' => 'decimal:2',
            'wardrobe_limit' => 'integer',
            'outfit_limit' => 'integer',
            'saved_looks_limit' => 'integer',
            'monthly_photo_tryon_credits' => 'integer',
            'allows_multi_item_outfits' => 'boolean',
            'features' => 'array',
            'is_active' => 'boolean',
        ];
    }

    public function subscriptions(): HasMany
    {
        return $this->hasMany(Subscription::class);
    }
}
