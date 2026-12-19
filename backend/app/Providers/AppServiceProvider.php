<?php

namespace App\Providers;

use App\Models\Clothing;
use App\Models\Outfit;
use App\Models\SavedLook;
use App\Policies\ClothingPolicy;
use App\Policies\OutfitPolicy;
use App\Policies\SavedLookPolicy;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        Gate::policy(Clothing::class, ClothingPolicy::class);
        Gate::policy(Outfit::class, OutfitPolicy::class);
        Gate::policy(SavedLook::class, SavedLookPolicy::class);

        RateLimiter::for('api', function (Request $request) {
            return Limit::perMinute(120)->by($request->user()?->id ?: $request->ip());
        });

        RateLimiter::for('auth', function (Request $request) {
            return Limit::perMinute(15)->by($request->ip());
        });

        RateLimiter::for('tryon', function (Request $request) {
            return Limit::perMinute(12)->by($request->user()?->id ?: $request->ip());
        });

        RateLimiter::for('paypal-webhook', function (Request $request) {
            return Limit::perMinute(60)->by($request->ip());
        });
    }
}
