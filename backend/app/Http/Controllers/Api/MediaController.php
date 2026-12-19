<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ClothingImage;
use App\Models\PhotoTryonJob;
use App\Models\SavedLook;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class MediaController extends Controller
{
    public function clothingImage(ClothingImage $clothingImage): StreamedResponse
    {
        $clothing = $clothingImage->clothing()->firstOrFail();
        Gate::authorize('view', $clothing);

        return $this->streamPrivateFile($clothingImage->disk, $clothingImage->path, $clothingImage->mime_type);
    }

    public function savedLook(SavedLook $savedLook): StreamedResponse
    {
        Gate::authorize('view', $savedLook);

        return $this->streamPrivateFile($savedLook->disk, $savedLook->image_path, $savedLook->mime_type);
    }

    public function sharedLookImage(string $shareToken): StreamedResponse
    {
        $look = SavedLook::where('share_token', $shareToken)
            ->where('is_shared', true)
            ->firstOrFail();

        return $this->streamPrivateFile($look->disk, $look->image_path, $look->mime_type);
    }

    public function tryonResult(Request $request, PhotoTryonJob $photoTryonJob): StreamedResponse
    {
        if ($photoTryonJob->user_id !== $request->user()->id && ! $request->user()->isAdmin()) {
            abort(403);
        }

        if (! $photoTryonJob->result_image_path) {
            abort(404);
        }

        return $this->streamPrivateFile('local', $photoTryonJob->result_image_path, 'image/png');
    }

    private function streamPrivateFile(string $disk, string $path, string $mimeType): StreamedResponse
    {
        if (! Storage::disk($disk)->exists($path)) {
            abort(404);
        }

        return Storage::disk($disk)->response($path, basename($path), [
            'Content-Type' => $mimeType,
            'Cache-Control' => 'private, max-age=300',
        ]);
    }
}
