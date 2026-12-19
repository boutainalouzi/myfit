<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PaymentWebhook extends Model
{
    protected $fillable = [
        'provider',
        'event_id',
        'event_type',
        'transmission_id',
        'verification_status',
        'processing_status',
        'processed_at',
        'payload',
        'error_message',
    ];

    protected function casts(): array
    {
        return [
            'processed_at' => 'datetime',
            'payload' => 'array',
        ];
    }
}
