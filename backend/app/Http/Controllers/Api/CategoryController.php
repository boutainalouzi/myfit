<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\CategoryResource;
use App\Http\Resources\ClothingResource;
use App\Models\Category;
use App\Models\Clothing;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CategoryController extends Controller
{
    public function index(): JsonResponse
    {
        $categories = Category::where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get();

        return response()->json([
            'categories' => CategoryResource::collection($categories),
        ]);
    }

    public function catalog(Request $request): JsonResponse
    {
        $query = Clothing::with(['category', 'images', 'primaryImage'])
            ->where('is_public_catalog', true)
            ->where('is_moderated_hidden', false);

        if ($request->filled('category_id')) {
            $query->where('category_id', (int) $request->input('category_id'));
        }

        if ($request->filled('garment_group')) {
            $group = $request->string('garment_group')->toString();
            $query->whereHas('category', fn ($q) => $q->where('garment_group', $group));
        }

        $items = $query->latest()->get();

        return response()->json([
            'items' => ClothingResource::collection($items),
        ]);
    }
}
