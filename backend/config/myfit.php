<?php

return [
    'frontend_url' => env('FRONTEND_URL', 'http://localhost:5173'),

    'media' => [
        'max_upload_kb' => 8192, // 8 MB
        'allowed_mimes' => ['image/jpeg', 'image/png', 'image/webp'],
        'min_dimension' => 120,
        'max_dimension' => 6000,
        'private_disk' => 'local',
        'public_disk' => 'public',
    ],

    'vton' => [
        'provider' => env('VTON_PROVIDER', 'none'), // 'none' | 'external_http'
        'endpoint_url' => env('VTON_ENDPOINT_URL', ''),
        'api_key' => env('VTON_API_KEY', ''),
        'model_name' => env('VTON_MODEL_NAME', 'fashn-vton-1.5'),
        'timeout_seconds' => (int) env('VTON_TIMEOUT_SECONDS', 60),
    ],

    'plans' => [
        'free' => [
            'wardrobe_limit' => 25,
            'outfit_limit' => 5,
            'saved_looks_limit' => 10,
            'monthly_photo_tryon_credits' => 2,
            'max_items_per_outfit' => 2,
        ],
        'premium' => [
            'price_usd' => 0.99,
            'wardrobe_limit' => 500,
            'outfit_limit' => 200,
            'saved_looks_limit' => 500,
            'monthly_photo_tryon_credits' => 30,
            'max_items_per_outfit' => 12,
        ],
    ],
];
