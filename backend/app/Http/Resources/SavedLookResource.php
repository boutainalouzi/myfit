<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class SavedLookResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'outfit_id' => $this->outfit_id,
            'title' => $this->title,
            'source_type' => $this->source_type,
            'image_url' => url('/api/media/saved-looks/'.$this->id),
            'mime_type' => $this->mime_type,
            'width' => $this->width,
            'height' => $this->height,
            'is_favorite' => (bool) $this->is_favorite,
            'is_shared' => (bool) $this->is_shared,
            'share_token' => $this->is_shared ? $this->share_token : null,
            'share_url' => $this->is_shared && $this->share_token
                ? rtrim((string) config('myfit.frontend_url'), '/').'/looks/shared/'.$this->share_token
                : null,
            'metadata' => $this->metadata ?? [],
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
