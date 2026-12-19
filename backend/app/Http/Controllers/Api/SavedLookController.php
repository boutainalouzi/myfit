<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\SavedLookResource;
use App\Models\Outfit;
use App\Models\SavedLook;
use App\Services\MediaStorageService;
use App\Services\PlanQuotaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;

class SavedLookController extends Controller
{
    public function __construct(
        private readonly MediaStorageService $media,
        private readonly PlanQuotaService $quota,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $looks = $request->user()
            ->savedLooks()
            ->latest()
            ->get();

        return response()->json([
            'looks' => SavedLookResource::collection($looks),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $this->quota->ensureCanSaveLook($user);

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:140'],
            'outfit_id' => ['nullable', 'integer', 'exists:outfits,id'],
            'source_type' => ['sometimes', 'in:live_mirror,photo_tryon,outfit_snapshot'],
            'metadata' => ['nullable', 'array'],
            'image' => ['required_without:image_data_url', 'file', 'max:8192'],
            'image_data_url' => ['required_without:image', 'string'],
        ]);

        if (! empty($validated['outfit_id'])) {
            $outfit = Outfit::findOrFail((int) $validated['outfit_id']);
            Gate::authorize('view', $outfit);
        }

        $directory = "myfit/users/{$user->id}/looks";
        $stored = $request->hasFile('image')
            ? $this->media->storeUploadedImage($request->file('image'), $directory, 'local')
            : $this->media->storeDataUrlImage((string) $validated['image_data_url'], $directory, 'local');

        $look = SavedLook::create([
            'user_id' => $user->id,
            'outfit_id' => $validated['outfit_id'] ?? null,
            'title' => $validated['title'],
            'source_type' => $validated['source_type'] ?? 'live_mirror',
            'disk' => $stored['disk'],
            'image_path' => $stored['path'],
            'mime_type' => $stored['mime_type'],
            'width' => $stored['width'],
            'height' => $stored['height'],
            'metadata' => $validated['metadata'] ?? [],
        ]);

        return response()->json([
            'message' => 'Look saved to your gallery.',
            'look' => new SavedLookResource($look),
        ], 201);
    }

    public function update(Request $request, SavedLook $savedLook): JsonResponse
    {
        Gate::authorize('update', $savedLook);

        $validated = $request->validate([
            'title' => ['sometimes', 'string', 'max:140'],
            'is_favorite' => ['sometimes', 'boolean'],
            'is_shared' => ['sometimes', 'boolean'],
        ]);

        if (array_key_exists('is_shared', $validated)) {
            if ($validated['is_shared'] && empty($savedLook->share_token)) {
                $savedLook->share_token = Str::random(32);
            }
        }

        $savedLook->fill($validated);
        $savedLook->save();

        return response()->json([
            'message' => 'Saved look updated.',
            'look' => new SavedLookResource($savedLook),
        ]);
    }

    public function destroy(SavedLook $savedLook): JsonResponse
    {
        Gate::authorize('delete', $savedLook);
        $this->media->deleteIfExists($savedLook->disk, $savedLook->image_path);
        $savedLook->delete();

        return response()->json([
            'message' => 'Saved look deleted.',
        ]);
    }

    public function showShared(string $shareToken): JsonResponse
    {
        $look = SavedLook::where('share_token', $shareToken)
            ->where('is_shared', true)
            ->firstOrFail();

        return response()->json([
            'look' => [
                'id' => $look->id,
                'title' => $look->title,
                'source_type' => $look->source_type,
                'image_url' => url('/api/public/looks/'.$look->share_token.'/image'),
                'created_at' => $look->created_at?->toIso8601String(),
            ],
        ]);
    }
}
