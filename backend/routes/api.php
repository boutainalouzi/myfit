<?php

use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\ClothingController;
use App\Http\Controllers\Api\FavoriteController;
use App\Http\Controllers\Api\MediaController;
use App\Http\Controllers\Api\OutfitController;
use App\Http\Controllers\Api\PhotoTryonController;
use App\Http\Controllers\Api\SavedLookController;
use App\Http\Controllers\Api\SubscriptionController;
use Illuminate\Support\Facades\Route;

// Public health & catalog
Route::get('/health', fn () => response()->json(['status' => 'ok', 'app' => 'MYFIT AR']));
Route::get('/categories', [CategoryController::class, 'index']);
Route::get('/catalog', [CategoryController::class, 'catalog']);
Route::get('/plans', [SubscriptionController::class, 'plans']);
Route::get('/tryon/capabilities', [PhotoTryonController::class, 'capabilities']);

// Public shared looks
Route::get('/public/looks/{shareToken}', [SavedLookController::class, 'showShared']);
Route::get('/public/looks/{shareToken}/image', [MediaController::class, 'sharedLookImage']);

// PayPal Webhook (unauthenticated server-to-server, verified via PayPal signature API)
Route::post('/webhooks/paypal', [SubscriptionController::class, 'webhook'])
    ->middleware('throttle:paypal-webhook');

// Authentication
Route::prefix('auth')->middleware('throttle:auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
    Route::post('/forgot-password', [AuthController::class, 'requestPasswordReset']);
    Route::post('/reset-password', [AuthController::class, 'resetPassword']);
});

// Authenticated user routes
Route::middleware(['auth:sanctum', 'active.user', 'throttle:api'])->group(function () {
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::put('/auth/profile', [AuthController::class, 'updateProfile']);
    Route::get('/dashboard', [AuthController::class, 'dashboard']);

    // Wardrobe / Clothes
    Route::get('/clothes', [ClothingController::class, 'index']);
    Route::post('/clothes', [ClothingController::class, 'store']);
    Route::get('/clothes/{clothing}', [ClothingController::class, 'show']);
    Route::put('/clothes/{clothing}', [ClothingController::class, 'update']);
    Route::delete('/clothes/{clothing}', [ClothingController::class, 'destroy']);
    Route::post('/clothes/{clothing}/images', [ClothingController::class, 'addImage']);
    Route::post('/clothes/{clothing}/tryon', [ClothingController::class, 'recordTryon']);

    // Favorites
    Route::get('/favorites', [FavoriteController::class, 'index']);
    Route::post('/favorites/{clothing}/toggle', [FavoriteController::class, 'toggle']);

    // Outfits
    Route::get('/outfits', [OutfitController::class, 'index']);
    Route::post('/outfits', [OutfitController::class, 'store']);
    Route::get('/outfits/{outfit}', [OutfitController::class, 'show']);
    Route::put('/outfits/{outfit}', [OutfitController::class, 'update']);
    Route::post('/outfits/{outfit}/duplicate', [OutfitController::class, 'duplicate']);
    Route::delete('/outfits/{outfit}', [OutfitController::class, 'destroy']);
    Route::post('/outfits/{outfit}/items', [OutfitController::class, 'addItem']);
    Route::delete('/outfits/{outfit}/items/{item}', [OutfitController::class, 'removeItem']);

    // Saved Looks
    Route::get('/looks', [SavedLookController::class, 'index']);
    Route::post('/looks', [SavedLookController::class, 'store']);
    Route::put('/looks/{savedLook}', [SavedLookController::class, 'update']);
    Route::delete('/looks/{savedLook}', [SavedLookController::class, 'destroy']);

    // Photo Virtual Try-On
    Route::get('/tryon/jobs', [PhotoTryonController::class, 'index']);
    Route::post('/tryon/photo', [PhotoTryonController::class, 'store'])->middleware('throttle:tryon');
    Route::delete('/tryon/jobs/{photoTryonJob}', [PhotoTryonController::class, 'destroy']);

    // Subscriptions & PayPal
    Route::get('/subscriptions/current', [SubscriptionController::class, 'current']);
    Route::post('/subscriptions/paypal', [SubscriptionController::class, 'createPayPalSubscription']);
    Route::post('/subscriptions/verify', [SubscriptionController::class, 'verifyStatus']);
    Route::post('/subscriptions/cancel', [SubscriptionController::class, 'cancel']);

    // Protected Private Media Streaming
    Route::get('/media/clothing-images/{clothingImage}', [MediaController::class, 'clothingImage']);
    Route::get('/media/saved-looks/{savedLook}', [MediaController::class, 'savedLook']);
    Route::get('/media/tryon-results/{photoTryonJob}', [MediaController::class, 'tryonResult']);

    // Admin Panel Routes
    Route::prefix('admin')->middleware('admin')->group(function () {
        Route::get('/overview', [AdminController::class, 'overview']);
        Route::get('/users', [AdminController::class, 'users']);
        Route::post('/users/{user}/toggle-active', [AdminController::class, 'toggleUserActive']);
        Route::post('/categories', [AdminController::class, 'storeCategory']);
        Route::put('/categories/{category}', [AdminController::class, 'updateCategory']);
        Route::get('/clothes', [AdminController::class, 'clothes']);
        Route::post('/clothes/{clothing}/toggle-moderation', [AdminController::class, 'toggleModeration']);
        Route::post('/clothes/{clothing}/toggle-catalog', [AdminController::class, 'toggleCatalog']);
        Route::get('/subscriptions', [AdminController::class, 'subscriptions']);
        Route::get('/logs', [AdminController::class, 'logs']);
    });
});
