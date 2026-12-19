<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable, SoftDeletes;

    protected $attributes = [
        'role' => 'user',
        'preferred_camera' => 'user',
        'is_active' => true,
    ];

    protected $fillable = [
        'name',
        'email',
        'password',
        'role',
        'avatar_path',
        'bio',
        'height_cm',
        'preferred_camera',
        'style_preferences',
        'is_active',
        'last_login_at',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'style_preferences' => 'array',
            'is_active' => 'boolean',
            'last_login_at' => 'datetime',
        ];
    }

    public function isAdmin(): bool
    {
        return $this->role === 'admin';
    }

    public function clothes(): HasMany
    {
        return $this->hasMany(Clothing::class);
    }

    public function outfits(): HasMany
    {
        return $this->hasMany(Outfit::class);
    }

    public function favorites(): HasMany
    {
        return $this->hasMany(Favorite::class);
    }

    public function favoriteClothes(): BelongsToMany
    {
        return $this->belongsToMany(Clothing::class, 'favorites')->withTimestamps();
    }

    public function savedLooks(): HasMany
    {
        return $this->hasMany(SavedLook::class);
    }

    public function subscriptions(): HasMany
    {
        return $this->hasMany(Subscription::class);
    }

    public function activeSubscription(): HasOne
    {
        return $this->hasOne(Subscription::class)
            ->where('status', 'active')
            ->where(function ($query) {
                $query->whereNull('current_period_end')
                    ->orWhere('current_period_end', '>', now());
            })
            ->latestOfMany();
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function usageCredits(): HasMany
    {
        return $this->hasMany(UsageCredit::class);
    }

    public function photoTryonJobs(): HasMany
    {
        return $this->hasMany(PhotoTryonJob::class);
    }

    public function hasActivePremium(): bool
    {
        $sub = $this->activeSubscription()->with('plan')->first();
        return $sub !== null && $sub->plan?->code === 'premium';
    }

    public function currentPlan(): Plan
    {
        $sub = $this->activeSubscription()->with('plan')->first();
        if ($sub?->plan) {
            return $sub->plan;
        }

        return Plan::where('code', 'free')->firstOrFail();
    }
}
