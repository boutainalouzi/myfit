<?php

namespace App\Http\Resources;

use App\Models\ClothingImage;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ClothingResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $user = $request->user();
        $images = $this->whenLoaded('images', fn () => $this->images, collect());
        $primary = $images->firstWhere('is_primary', true) ?? $images->first() ?? $this->primaryImage;

        $formatImage = function (?ClothingImage $img): ?array {
            if (! $img) {
                return null;
            }

            $url = $img->disk === 'public'
                ? url('/storage/'.$img->path)
                : url('/api/media/clothing-images/'.$img->id);

            return [
                'id' => $img->id,
                'url' => $url,
                'mime_type' => $img->mime_type,
                'width' => $img->width,
                'height' => $img->height,
                'has_transparency' => (bool) $img->has_transparency,
                'is_primary' => (bool) $img->is_primary,
                'variant_color' => $img->variant_color,
            ];
        };

        $isFavorited = false;
        if ($user) {
            if ($this->relationLoaded('favorites')) {
                $isFavorited = $this->favorites->contains('user_id', $user->id);
            } else {
                $isFavorited = $this->favorites()->where('user_id', $user->id)->exists();
            }
        }

        return [
            'id' => $this->id,
            'user_id' => $this->user_id,
            'name' => $this->name,
            'color' => $this->color,
            'color_hex' => $this->color_hex,
            'brand' => $this->brand,
            'size' => $this->size,
            'notes' => $this->notes,
            'is_public_catalog' => (bool) $this->is_public_catalog,
            'is_moderated_hidden' => (bool) $this->is_moderated_hidden,
            'try_on_count' => $this->try_on_count,
            'is_favorited' => $isFavorited,
            'category' => $this->whenLoaded('category', fn () => new CategoryResource($this->category)),
            'primary_image' => $formatImage($primary),
            'images' => $images->map($formatImage)->values(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
