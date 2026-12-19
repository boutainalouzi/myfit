<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class OutfitResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'user_id' => $this->user_id,
            'name' => $this->name,
            'description' => $this->description,
            'occasion' => $this->occasion,
            'season' => $this->season,
            'is_favorite' => (bool) $this->is_favorite,
            'last_used_at' => $this->last_used_at?->toIso8601String(),
            'items' => $this->whenLoaded('items', function () {
                return $this->items->map(fn ($item) => [
                    'id' => $item->id,
                    'slot' => $item->slot,
                    'layer_order' => $item->layer_order,
                    'variant_color' => $item->variant_color,
                    'transform_overrides' => $item->transform_overrides,
                    'clothing' => $item->relationLoaded('clothing') && $item->clothing
                        ? new ClothingResource($item->clothing)
                        : null,
                ])->values();
            }),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
