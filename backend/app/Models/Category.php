<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Category extends Model
{
    protected $fillable = [
        'name',
        'slug',
        'garment_group',
        'fitting_layer',
        'description',
        'is_active',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'fitting_layer' => 'integer',
            'sort_order' => 'integer',
        ];
    }

    public function clothes(): HasMany
    {
        return $this->hasMany(Clothing::class);
    }
}
