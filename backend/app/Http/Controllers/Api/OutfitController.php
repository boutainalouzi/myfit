<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\OutfitResource;
use App\Models\Clothing;
use App\Models\Outfit;
use App\Models\OutfitItem;
use App\Services\PlanQuotaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class OutfitController extends Controller
{
    public function __construct(private readonly PlanQuotaService $quota) {}

    public function index(Request $request): JsonResponse
    {
        $outfits = $request->user()
            ->outfits()
            ->with(['items.clothing.category', 'items.clothing.images', 'items.clothing.primaryImage'])
            ->latest()
            ->get();

        return response()->json([
            'outfits' => OutfitResource::collection($outfits),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
            'occasion' => ['nullable', 'string', 'max:60'],
            'season' => ['nullable', 'string', 'max:40'],
            'items' => ['required', 'array', 'min:1', 'max:12'],
            'items.*.clothing_id' => ['required', 'integer', 'exists:clothes,id'],
            'items.*.slot' => ['required', 'in:top,outerwear,bottom,dress,footwear,bag,accessory'],
            'items.*.variant_color' => ['nullable', 'string', 'max:50'],
            'items.*.transform_overrides' => ['nullable', 'array'],
        ]);

        $this->quota->ensureCanCreateOutfit($user, count($validated['items']), true);

        // Verify ownership or public catalog access for every selected garment
        $clothesById = Clothing::with('category')
            ->whereIn('id', collect($validated['items'])->pluck('clothing_id'))
            ->get()
            ->keyBy('id');

        foreach ($validated['items'] as $item) {
            $clothing = $clothesById->get((int) $item['clothing_id']);
            if (! $clothing || (! $clothing->is_public_catalog && $clothing->user_id !== $user->id)) {
                return response()->json(['message' => 'You do not have access to one of the selected garments.'], 403);
            }
        }

        $outfit = DB::transaction(function () use ($user, $validated, $clothesById) {
            $outfit = Outfit::create([
                'user_id' => $user->id,
                'name' => $validated['name'],
                'description' => $validated['description'] ?? null,
                'occasion' => $validated['occasion'] ?? null,
                'season' => $validated['season'] ?? null,
                'last_used_at' => now(),
            ]);

            foreach ($validated['items'] as $item) {
                $clothing = $clothesById->get((int) $item['clothing_id']);
                OutfitItem::create([
                    'outfit_id' => $outfit->id,
                    'clothing_id' => $clothing->id,
                    'slot' => $item['slot'],
                    'layer_order' => $clothing->category?->fitting_layer ?? 20,
                    'variant_color' => $item['variant_color'] ?? null,
                    'transform_overrides' => $item['transform_overrides'] ?? null,
                ]);
            }

            return $outfit;
        });

        $outfit->load(['items.clothing.category', 'items.clothing.images', 'items.clothing.primaryImage']);

        return response()->json([
            'message' => 'Outfit created.',
            'outfit' => new OutfitResource($outfit),
        ], 201);
    }

    public function show(Outfit $outfit): JsonResponse
    {
        Gate::authorize('view', $outfit);
        $outfit->load(['items.clothing.category', 'items.clothing.images', 'items.clothing.primaryImage']);

        return response()->json([
            'outfit' => new OutfitResource($outfit),
        ]);
    }

    public function update(Request $request, Outfit $outfit): JsonResponse
    {
        Gate::authorize('update', $outfit);
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
            'occasion' => ['nullable', 'string', 'max:60'],
            'season' => ['nullable', 'string', 'max:40'],
            'is_favorite' => ['sometimes', 'boolean'],
            'items' => ['sometimes', 'array', 'min:1', 'max:12'],
            'items.*.clothing_id' => ['required_with:items', 'integer', 'exists:clothes,id'],
            'items.*.slot' => ['required_with:items', 'in:top,outerwear,bottom,dress,footwear,bag,accessory'],
            'items.*.variant_color' => ['nullable', 'string', 'max:50'],
            'items.*.transform_overrides' => ['nullable', 'array'],
        ]);

        if (isset($validated['items'])) {
            $this->quota->ensureCanCreateOutfit($user, count($validated['items']), false);
        }

        DB::transaction(function () use ($outfit, $validated, $user) {
            $outfit->fill(collect($validated)->only(['name', 'description', 'occasion', 'season', 'is_favorite'])->toArray());
            $outfit->last_used_at = now();
            $outfit->save();

            if (isset($validated['items'])) {
                $clothesById = Clothing::with('category')
                    ->whereIn('id', collect($validated['items'])->pluck('clothing_id'))
                    ->get()
                    ->keyBy('id');

                $outfit->items()->delete();
                foreach ($validated['items'] as $item) {
                    $clothing = $clothesById->get((int) $item['clothing_id']);
                    if (! $clothing || (! $clothing->is_public_catalog && $clothing->user_id !== $user->id)) {
                        abort(403, 'Unauthorized garment selection.');
                    }

                    OutfitItem::create([
                        'outfit_id' => $outfit->id,
                        'clothing_id' => $clothing->id,
                        'slot' => $item['slot'],
                        'layer_order' => $clothing->category?->fitting_layer ?? 20,
                        'variant_color' => $item['variant_color'] ?? null,
                        'transform_overrides' => $item['transform_overrides'] ?? null,
                    ]);
                }
            }
        });

        $outfit->load(['items.clothing.category', 'items.clothing.images', 'items.clothing.primaryImage']);

        return response()->json([
            'message' => 'Outfit updated.',
            'outfit' => new OutfitResource($outfit),
        ]);
    }

    public function duplicate(Request $request, Outfit $outfit): JsonResponse
    {
        Gate::authorize('view', $outfit);
        $user = $request->user();
        $outfit->load('items');

        $this->quota->ensureCanCreateOutfit($user, $outfit->items->count(), true);

        $copy = DB::transaction(function () use ($outfit, $user) {
            $copy = Outfit::create([
                'user_id' => $user->id,
                'name' => $outfit->name.' (Copy)',
                'description' => $outfit->description,
                'occasion' => $outfit->occasion,
                'season' => $outfit->season,
            ]);

            foreach ($outfit->items as $item) {
                OutfitItem::create([
                    'outfit_id' => $copy->id,
                    'clothing_id' => $item->clothing_id,
                    'slot' => $item->slot,
                    'layer_order' => $item->layer_order,
                    'variant_color' => $item->variant_color,
                    'transform_overrides' => $item->transform_overrides,
                ]);
            }

            return $copy;
        });

        $copy->load(['items.clothing.category', 'items.clothing.images', 'items.clothing.primaryImage']);

        return response()->json([
            'message' => 'Outfit duplicated.',
            'outfit' => new OutfitResource($copy),
        ], 201);
    }

    public function destroy(Outfit $outfit): JsonResponse
    {
        Gate::authorize('delete', $outfit);
        $outfit->delete();

        return response()->json(['message' => 'Outfit deleted.']);
    }

    public function addItem(Request $request, Outfit $outfit): JsonResponse
    {
        Gate::authorize('update', $outfit);
        $user = $request->user();

        $validated = $request->validate([
            'clothing_id' => ['required', 'integer', 'exists:clothes,id'],
            'slot' => ['required', 'in:top,outerwear,bottom,dress,footwear,bag,accessory'],
            'variant_color' => ['nullable', 'string', 'max:50'],
        ]);

        $clothing = Clothing::with('category')->findOrFail($validated['clothing_id']);
        Gate::authorize('view', $clothing);

        $newCount = $outfit->items()->count() + 1;
        $this->quota->ensureCanCreateOutfit($user, $newCount, false);

        OutfitItem::updateOrCreate(
            ['outfit_id' => $outfit->id, 'slot' => $validated['slot'], 'clothing_id' => $clothing->id],
            [
                'layer_order' => $clothing->category?->fitting_layer ?? 20,
                'variant_color' => $validated['variant_color'] ?? null,
            ]
        );

        $outfit->load(['items.clothing.category', 'items.clothing.images', 'items.clothing.primaryImage']);

        return response()->json([
            'message' => 'Garment added to outfit.',
            'outfit' => new OutfitResource($outfit),
        ]);
    }

    public function removeItem(Outfit $outfit, OutfitItem $item): JsonResponse
    {
        Gate::authorize('update', $outfit);
        if ($item->outfit_id !== $outfit->id) {
            return response()->json(['message' => 'Item does not belong to this outfit.'], 404);
        }

        $item->delete();
        $outfit->load(['items.clothing.category', 'items.clothing.images', 'items.clothing.primaryImage']);

        return response()->json([
            'message' => 'Garment removed from outfit.',
            'outfit' => new OutfitResource($outfit),
        ]);
    }
}
