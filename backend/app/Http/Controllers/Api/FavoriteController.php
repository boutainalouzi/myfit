<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ClothingResource;
use App\Models\Clothing;
use App\Models\Favorite;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class FavoriteController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $items = $request->user()
            ->favoriteClothes()
            ->with(['category', 'images', 'primaryImage', 'favorites'])
            ->get();

        return response()->json([
            'items' => ClothingResource::collection($items),
        ]);
    }

    public function toggle(Request $request, Clothing $clothing): JsonResponse
    {
        Gate::authorize('view', $clothing);
        $user = $request->user();

        $existing = Favorite::where('user_id', $user->id)
            ->where('clothing_id', $clothing->id)
            ->first();

        if ($existing) {
            $existing->delete();
            $favorited = false;
        } else {
            Favorite::create([
                'user_id' => $user->id,
                'clothing_id' => $clothing->id,
            ]);
            $favorited = true;
        }

        return response()->json([
            'is_favorited' => $favorited,
            'message' => $favorited ? 'Added to favorites.' : 'Removed from favorites.',
        ]);
    }
}
