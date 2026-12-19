<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\CategoryResource;
use App\Http\Resources\ClothingResource;
use App\Http\Resources\UserResource;
use App\Models\AdminLog;
use App\Models\Category;
use App\Models\Clothing;
use App\Models\Outfit;
use App\Models\Payment;
use App\Models\PhotoTryonJob;
use App\Models\SavedLook;
use App\Models\Subscription;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class AdminController extends Controller
{
    public function overview(): JsonResponse
    {
        return response()->json([
            'metrics' => [
                'total_users' => User::count(),
                'active_users' => User::where('is_active', true)->count(),
                'active_premium_subscriptions' => Subscription::where('status', 'active')->count(),
                'total_revenue_usd' => (float) Payment::where('status', 'completed')->sum('amount'),
                'total_clothes' => Clothing::count(),
                'catalog_clothes' => Clothing::where('is_public_catalog', true)->count(),
                'total_outfits' => Outfit::count(),
                'total_saved_looks' => SavedLook::count(),
                'tryon_jobs_total' => PhotoTryonJob::count(),
            ],
            'recent_logs' => AdminLog::with('adminUser:id,name,email')->latest()->take(15)->get(),
        ]);
    }

    public function users(Request $request): JsonResponse
    {
        $query = User::withCount(['clothes', 'outfits', 'savedLooks'])
            ->with(['activeSubscription.plan'])
            ->latest();

        if ($request->filled('search')) {
            $search = $request->string('search')->toString();
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        $users = $query->paginate(25);

        return response()->json($users);
    }

    public function toggleUserActive(Request $request, User $user): JsonResponse
    {
        if ($user->id === $request->user()->id) {
            return response()->json(['message' => 'You cannot deactivate your own admin account.'], 422);
        }

        $user->update(['is_active' => ! $user->is_active]);

        $this->log($request, 'user.toggle_active', User::class, $user->id, ['is_active' => $user->is_active]);

        return response()->json([
            'message' => $user->is_active ? 'User activated.' : 'User deactivated.',
            'user' => new UserResource($user),
        ]);
    }

    public function storeCategory(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'garment_group' => ['required', 'in:top,outerwear,bottom,dress,footwear,bag,accessory'],
            'fitting_layer' => ['required', 'integer', 'min:1', 'max:100'],
            'description' => ['nullable', 'string', 'max:255'],
            'sort_order' => ['sometimes', 'integer', 'min:0', 'max:999'],
        ]);

        $category = Category::create([
            'name' => $validated['name'],
            'slug' => Str::slug($validated['name']),
            'garment_group' => $validated['garment_group'],
            'fitting_layer' => $validated['fitting_layer'],
            'description' => $validated['description'] ?? null,
            'sort_order' => $validated['sort_order'] ?? 50,
            'is_active' => true,
        ]);

        $this->log($request, 'category.created', Category::class, $category->id, $validated);

        return response()->json(['category' => new CategoryResource($category)], 201);
    }

    public function updateCategory(Request $request, Category $category): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:80'],
            'garment_group' => ['sometimes', 'in:top,outerwear,bottom,dress,footwear,bag,accessory'],
            'fitting_layer' => ['sometimes', 'integer', 'min:1', 'max:100'],
            'description' => ['nullable', 'string', 'max:255'],
            'is_active' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0', 'max:999'],
        ]);

        $category->update($validated);
        $this->log($request, 'category.updated', Category::class, $category->id, $validated);

        return response()->json(['category' => new CategoryResource($category)]);
    }

    public function clothes(): JsonResponse
    {
        $items = Clothing::with(['user:id,name,email', 'category', 'images', 'primaryImage'])
            ->latest()
            ->take(100)
            ->get();

        return response()->json(['items' => ClothingResource::collection($items)]);
    }

    public function toggleModeration(Request $request, Clothing $clothing): JsonResponse
    {
        $clothing->update(['is_moderated_hidden' => ! $clothing->is_moderated_hidden]);
        $this->log($request, 'clothing.moderation_toggled', Clothing::class, $clothing->id, [
            'is_moderated_hidden' => $clothing->is_moderated_hidden,
        ]);

        return response()->json([
            'is_moderated_hidden' => $clothing->is_moderated_hidden,
        ]);
    }

    public function toggleCatalog(Request $request, Clothing $clothing): JsonResponse
    {
        $clothing->update(['is_public_catalog' => ! $clothing->is_public_catalog]);
        $this->log($request, 'clothing.catalog_toggled', Clothing::class, $clothing->id, [
            'is_public_catalog' => $clothing->is_public_catalog,
        ]);

        return response()->json([
            'is_public_catalog' => $clothing->is_public_catalog,
        ]);
    }

    public function subscriptions(): JsonResponse
    {
        $subscriptions = Subscription::with(['user:id,name,email', 'plan:id,code,name,price_usd'])
            ->latest()
            ->take(100)
            ->get();

        $payments = Payment::with('user:id,name,email')
            ->latest()
            ->take(100)
            ->get();

        return response()->json([
            'subscriptions' => $subscriptions,
            'payments' => $payments,
        ]);
    }

    public function logs(): JsonResponse
    {
        return response()->json([
            'logs' => AdminLog::with('adminUser:id,name,email')->latest()->take(100)->get(),
        ]);
    }

    private function log(Request $request, string $action, ?string $targetType = null, ?int $targetId = null, array $details = []): void
    {
        AdminLog::create([
            'admin_user_id' => $request->user()?->id,
            'action' => $action,
            'target_type' => $targetType,
            'target_id' => $targetId,
            'ip_address' => $request->ip(),
            'details' => $details,
        ]);
    }
}
