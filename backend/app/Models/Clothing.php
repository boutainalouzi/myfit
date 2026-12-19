<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;

class Clothing extends Model
{
    use SoftDeletes;

    protected $table = 'clothes';

    protected $fillable = [
        'user_id',
        'category_id',
        'name',
        'color',
        'color_hex',
        'brand',
        'size',
        'notes',
        'is_public_catalog',
        'is_moderated_hidden',
        'try_on_count',
        'last_worn_at',
    ];

    protected function casts(): array
    {
        return [
            'is_public_catalog' => 'boolean',
            'is_moderated_hidden' => 'boolean',
            'try_on_count' => 'integer',
            'last_worn_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function images(): HasMany
    {
        return $this->hasMany(ClothingImage::class)->orderByDesc('is_primary');
    }

    public function primaryImage(): HasOne
    {
        return $this->hasOne(ClothingImage::class)->where('is_primary', true)->latestOfMany();
    }

    public function favorites(): HasMany
    {
        return $this->hasMany(Favorite::class);
    }

    public function outfitItems(): HasMany
    {
        return $this->hasMany(OutfitItem::class);
    }
}
