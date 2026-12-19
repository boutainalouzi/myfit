<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ClothingImage extends Model
{
    protected $fillable = [
        'clothing_id',
        'disk',
        'path',
        'original_filename',
        'mime_type',
        'size_bytes',
        'width',
        'height',
        'has_transparency',
        'is_primary',
        'variant_color',
    ];

    protected function casts(): array
    {
        return [
            'has_transparency' => 'boolean',
            'is_primary' => 'boolean',
            'size_bytes' => 'integer',
            'width' => 'integer',
            'height' => 'integer',
        ];
    }

    public function clothing(): BelongsTo
    {
        return $this->belongsTo(Clothing::class);
    }
}
