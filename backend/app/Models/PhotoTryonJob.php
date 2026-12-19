<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PhotoTryonJob extends Model
{
    protected $fillable = [
        'user_id',
        'status',
        'provider',
        'person_image_path',
        'result_image_path',
        'clothing_ids',
        'error_code',
        'error_message',
        'processing_ms',
    ];

    protected function casts(): array
    {
        return [
            'clothing_ids' => 'array',
            'processing_ms' => 'integer',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
