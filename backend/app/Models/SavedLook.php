<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class SavedLook extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'user_id',
        'outfit_id',
        'title',
        'source_type',
        'disk',
        'image_path',
        'mime_type',
        'width',
        'height',
        'is_favorite',
        'is_shared',
        'share_token',
        'metadata',
    ];

    protected function casts(): array
    {
        return [
            'is_favorite' => 'boolean',
            'is_shared' => 'boolean',
            'width' => 'integer',
            'height' => 'integer',
            'metadata' => 'array',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function outfit(): BelongsTo
    {
        return $this->belongsTo(Outfit::class);
    }
}
