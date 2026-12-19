<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class OutfitItem extends Model
{
    protected $fillable = [
        'outfit_id',
        'clothing_id',
        'slot',
        'layer_order',
        'variant_color',
        'transform_overrides',
    ];

    protected function casts(): array
    {
        return [
            'layer_order' => 'integer',
            'transform_overrides' => 'array',
        ];
    }

    public function outfit(): BelongsTo
    {
        return $this->belongsTo(Outfit::class);
    }

    public function clothing(): BelongsTo
    {
        return $this->belongsTo(Clothing::class);
    }
}
