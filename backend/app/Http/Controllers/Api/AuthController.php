<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\OutfitResource;
use App\Http\Resources\SavedLookResource;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\PlanQuotaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;

class AuthController extends Controller
{
    public function __construct(private readonly PlanQuotaService $quota) {}

    public function register(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'string', 'email:rfc', 'max:190', 'unique:users,email'],
            'password' => ['required', 'confirmed', Password::min(8)->letters()->numbers()],
        ]);

        $user = User::create([
            'name' => $validated['name'],
            'email' => strtolower($validated['email']),
            'password' => $validated['password'],
            'role' => 'user',
            'is_active' => true,
            'last_login_at' => now(),
        ]);

        $token = $user->createToken('myfit-web')->plainTextToken;

        return response()->json([
            'message' => 'Welcome to MYFIT AR.',
            'token' => $token,
            'user' => new UserResource($user),
            'billing' => $this->quota->getUsageSummary($user),
        ], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::where('email', strtolower($validated['email']))->first();

        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            return response()->json([
                'message' => 'Invalid email or password.',
            ], 401);
        }

        if (! $user->is_active) {
            return response()->json([
                'message' => 'This account is currently deactivated.',
            ], 403);
        }

        $user->update(['last_login_at' => now()]);
        $token = $user->createToken('myfit-web')->plainTextToken;

        return response()->json([
            'message' => 'Signed in successfully.',
            'token' => $token,
            'user' => new UserResource($user),
            'billing' => $this->quota->getUsageSummary($user),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()?->currentAccessToken()?->delete();

        return response()->json([
            'message' => 'Signed out successfully.',
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'user' => new UserResource($user),
            'billing' => $this->quota->getUsageSummary($user),
        ]);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'bio' => ['nullable', 'string', 'max:500'],
            'height_cm' => ['nullable', 'integer', 'min:100', 'max:250'],
            'preferred_camera' => ['sometimes', 'in:user,environment'],
            'style_preferences' => ['nullable', 'array', 'max:10'],
            'style_preferences.*' => ['string', 'max:40'],
            'current_password' => ['nullable', 'required_with:new_password', 'string'],
            'new_password' => ['nullable', 'confirmed', Password::min(8)->letters()->numbers()],
        ]);

        if (! empty($validated['new_password'])) {
            if (! Hash::check((string) $validated['current_password'], $user->password)) {
                return response()->json([
                    'message' => 'Current password does not match.',
                ], 422);
            }
            $user->password = $validated['new_password'];
        }

        $user->fill(collect($validated)->only([
            'name',
            'bio',
            'height_cm',
            'preferred_camera',
            'style_preferences',
        ])->toArray());
        $user->save();

        return response()->json([
            'message' => 'Profile updated.',
            'user' => new UserResource($user),
        ]);
    }

    public function dashboard(Request $request): JsonResponse
    {
        $user = $request->user();

        $recentLooks = $user->savedLooks()->latest()->take(4)->get();
        $recentOutfits = $user->outfits()->with(['items.clothing.category', 'items.clothing.images'])->latest()->take(4)->get();

        return response()->json([
            'user' => new UserResource($user),
            'billing' => $this->quota->getUsageSummary($user),
            'stats' => [
                'total_clothes' => $user->clothes()->count(),
                'saved_outfits' => $user->outfits()->count(),
                'favorite_items' => $user->favorites()->count(),
                'saved_looks' => $user->savedLooks()->count(),
            ],
            'recent_looks' => SavedLookResource::collection($recentLooks),
            'recent_outfits' => OutfitResource::collection($recentOutfits),
        ]);
    }

    public function requestPasswordReset(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
        ]);

        $email = strtolower($validated['email']);
        $user = User::where('email', $email)->first();

        if ($user) {
            $rawToken = Str::random(48);
            DB::table('password_reset_tokens')->updateOrInsert(
                ['email' => $email],
                ['token' => Hash::make($rawToken), 'created_at' => now()]
            );

            // In production with SMTP configured, dispatch PasswordReset notification here.
            // Log only non-sensitive confirmation; in local dev return token hint if APP_DEBUG=true?
            // Security best practice: never expose reset tokens in API responses.
            logger()->info('Password reset requested', ['user_id' => $user->id]);
        }

        return response()->json([
            'message' => 'If an account matches that email address, password reset instructions have been issued.',
        ]);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'token' => ['required', 'string'],
            'password' => ['required', 'confirmed', Password::min(8)->letters()->numbers()],
        ]);

        $email = strtolower($validated['email']);
        $record = DB::table('password_reset_tokens')->where('email', $email)->first();

        if (! $record || ! Hash::check($validated['token'], $record->token)) {
            return response()->json(['message' => 'Invalid or expired reset token.'], 422);
        }

        $user = User::where('email', $email)->firstOrFail();
        $user->update(['password' => $validated['password']]);
        DB::table('password_reset_tokens')->where('email', $email)->delete();

        return response()->json(['message' => 'Password updated. You may now sign in.']);
    }
}
