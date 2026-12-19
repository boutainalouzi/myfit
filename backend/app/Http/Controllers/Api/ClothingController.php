<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ClothingResource;
use App\Models\Clothing;
use App\Models\ClothingImage;
use App\Services\MediaStorageService;
use App\Services\PlanQuotaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class ClothingController extends Controller
{
    public function __construct(
        private readonly MediaStorageService $media,
        private readonly PlanQuotaService $quota,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $includeCatalog = $request->boolean('include_catalog', false);

        $query = Clothing::with(['category', 'images', 'primaryImage', 'favorites'])
            ->where('is_moderated_hidden', false);

        if ($includeCatalog) {
            $query->where(function ($q) use ($user) {
                $q->where('user_id', $user->id)
                    ->orWhere('is_public_catalog', true);
            });
        } else {
            $query->where('user_id', $user->id);
        }

        if ($request->filled('category_id')) {
            $query->where('category_id', (int) $request->input('category_id'));
        }

        if ($request->filled('garment_group')) {
            $group = $request->string('garment_group')->toString();
            $query->whereHas('category', fn ($q) => $q->where('garment_group', $group));
        }

        if ($request->filled('color')) {
            $color = $request->string('color')->toString();
            $query->where('color', 'like', "%{$color}%");
        }

        if ($request->filled('search')) {
            $search = $request->string('search')->toString();
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('brand', 'like', "%{$search}%")
                    ->orWhere('color', 'like', "%{$search}%");
            });
        }

        if ($request->boolean('favorites_only', false)) {
            $query->whereHas('favorites', fn ($q) => $q->where('user_id', $user->id));
        }

        $clothes = $query->latest()->get();

        return response()->json([
            'items' => ClothingResource::collection($clothes),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $this->quota->ensureCanAddClothing($user);

        $validated = $request->validate([
            'category_id' => ['required', 'integer', 'exists:categories,id'],
            'name' => ['required', 'string', 'max:140'],
            'color' => ['required', 'string', 'max:50'],
            'color_hex' => ['nullable', 'string', 'max:16'],
            'brand' => ['nullable', 'string', 'max:80'],
            'size' => ['nullable', 'string', 'max:30'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'image' => ['required_without:image_data_url', 'file', 'max:8192'],
            'image_data_url' => ['required_without:image', 'string'],
        ]);

        $directory = "myfit/users/{$user->id}/clothes";
        $stored = $request->hasFile('image')
            ? $this->media->storeUploadedImage($request->file('image'), $directory, 'local')
            : $this->media->storeDataUrlImage((string) $validated['image_data_url'], $directory, 'local');

        $clothing = DB::transaction(function () use ($user, $validated, $stored) {
            $clothing = Clothing::create([
                'user_id' => $user->id,
                'category_id' => (int) $validated['category_id'],
                'name' => $validated['name'],
                'color' => $validated['color'],
                'color_hex' => $validated['color_hex'] ?? null,
                'brand' => $validated['brand'] ?? null,
                'size' => $validated['size'] ?? null,
                'notes' => $validated['notes'] ?? null,
            ]);

            ClothingImage::create([
                'clothing_id' => $clothing->id,
                'disk' => $stored['disk'],
                'path' => $stored['path'],
                'original_filename' => $stored['original_filename'],
                'mime_type' => $stored['mime_type'],
                'size_bytes' => $stored['size_bytes'],
                'width' => $stored['width'],
                'height' => $stored['height'],
                'has_transparency' => $stored['has_transparency'],
                'is_primary' => true,
                'variant_color' => $validated['color'],
            ]);

            return $clothing;
        });

        $clothing->load(['category', 'images', 'primaryImage', 'favorites']);

        return response()->json([
            'message' => 'Garment added to your wardrobe.',
            'item' => new ClothingResource($clothing),
        ], 201);
    }

    public function show(Clothing $clothing): JsonResponse
    {
        Gate::authorize('view', $clothing);
        $clothing->load(['category', 'images', 'primaryImage', 'favorites']);

        return response()->json([
            'item' => new ClothingResource($clothing),
        ]);
    }

    public function update(Request $request, Clothing $clothing): JsonResponse
    {
        Gate::authorize('update', $clothing);

        $validated = $request->validate([
            'category_id' => ['sometimes', 'integer', 'exists:categories,id'],
            'name' => ['sometimes', 'string', 'max:140'],
            'color' => ['sometimes', 'string', 'max:50'],
            'color_hex' => ['nullable', 'string', 'max:16'],
            'brand' => ['nullable', 'string', 'max:80'],
            'size' => ['nullable', 'string', 'max:30'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $clothing->update($validated);
        $clothing->load(['category', 'images', 'primaryImage', 'favorites']);

        return response()->json([
            'message' => 'Garment updated.',
            'item' => new ClothingResource($clothing),
        ]);
    }

    public function destroy(Clothing $clothing): JsonResponse
    {
        Gate::authorize('delete', $clothing);

        foreach ($clothing->images as $image) {
            if ($image->disk === 'local') {
                $this->media->deleteIfExists($image->disk, $image->path);
            }
        }

        $clothing->delete();

        return response()->json([
            'message' => 'Garment removed from your wardrobe.',
        ]);
    }

    public function addImage(Request $request, Clothing $clothing): JsonResponse
    {
        Gate::authorize('update', $clothing);

        $validated = $request->validate([
            'variant_color' => ['nullable', 'string', 'max:50'],
            'is_primary' => ['sometimes', 'boolean'],
            'image' => ['required_without:image_data_url', 'file', 'max:8192'],
            'image_data_url' => ['required_without:image', 'string'],
        ]);

        $directory = "myfit/users/{$clothing->user_id}/clothes";
        $stored = $request->hasFile('image')
            ? $this->media->storeUploadedImage($request->file('image'), $directory, 'local')
            : $this->media->storeDataUrlImage((string) $validated['image_data_url'], $directory, 'local');

        $isPrimary = $request->boolean('is_primary', false);
        if ($isPrimary) {
            $clothing->images()->update(['is_primary' => false]);
        }

        ClothingImage::create([
            'clothing_id' => $clothing->id,
            'disk' => $stored['disk'],
            'path' => $stored['path'],
            'original_filename' => $stored['original_filename'],
            'mime_type' => $stored['mime_type'],
            'size_bytes' => $stored['size_bytes'],
            'width' => $stored['width'],
            'height' => $stored['height'],
            'has_transparency' => $stored['has_transparency'],
            'is_primary' => $isPrimary,
            'variant_color' => $validated['variant_color'] ?? $clothing->color,
        ]);

        $clothing->load(['category', 'images', 'primaryImage', 'favorites']);

        return response()->json([
            'message' => 'Garment image uploaded.',
            'item' => new ClothingResource($clothing),
        ], 201);
    }

    public function recordTryon(Clothing $clothing): JsonResponse
    {
        Gate::authorize('view', $clothing);
        $clothing->increment('try_on_count');
        $clothing->update(['last_worn_at' => now()]);

        return response()->json(['try_on_count' => $clothing->try_on_count]);
    }
}
