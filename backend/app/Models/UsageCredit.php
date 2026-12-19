<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class UsageCredit extends Model
{
    protected $fillable = [
        'user_id',
        'period_ym',
        'photo_tryon_used',
        'photo_tryon_limit',
        'last_tryon_at',
    ];

    protected function casts(): array
    {
        return [
            'photo_tryon_used' => 'integer',
            'photo_tryon_limit' => 'integer',
            'last_tryon_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
