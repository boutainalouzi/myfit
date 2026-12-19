<?php

namespace App\Services;

use App\Models\Clothing;
use App\Models\PhotoTryonJob;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class VirtualTryOnService
{
    public function __construct(
        private readonly MediaStorageService $media,
        private readonly PlanQuotaService $quota,
    ) {}

    public function getCapabilities(): array
    {
        $provider = (string) config('myfit.vton.provider', 'none');
        $endpoint = (string) config('myfit.vton.endpoint_url', '');
        $configured = $provider === 'external_http' && $endpoint !== '';

        return [
            'available' => $configured,
            'provider' => $provider,
            'model_name' => (string) config('myfit.vton.model_name', 'fashn-vton-1.5'),
            'reason' => $configured
                ? null
                : 'Photorealistic Photo Virtual Try-On requires an external NVIDIA CUDA GPU inference worker (e.g., FASHN VTON v1.5 under Apache-2.0). Live AR Mirror runs locally in your browser via MediaPipe.',
        ];
    }

    /**
     * @param  array<int, Clothing>  $clothes
     */
    public function submitPhotoTryon(User $user, UploadedFile $personImage, array $clothes): PhotoTryonJob
    {
        $credit = $this->quota->ensureHasPhotoTryonCredits($user);
        $storedPerson = $this->media->storeUploadedImage($personImage, "myfit/users/{$user->id}/tryon-inputs", 'local');

        $capabilities = $this->getCapabilities();
        $clothingIds = array_map(fn (Clothing $c) => $c->id, $clothes);

        if (! $capabilities['available']) {
            return PhotoTryonJob::create([
                'user_id' => $user->id,
                'status' => 'unavailable',
                'provider' => $capabilities['provider'],
                'person_image_path' => $storedPerson['path'],
                'clothing_ids' => $clothingIds,
                'error_code' => 'VTON_PROVIDER_UNCONFIGURED',
                'error_message' => $capabilities['reason'],
            ]);
        }

        $startedAt = microtime(true);
        $job = PhotoTryonJob::create([
            'user_id' => $user->id,
            'status' => 'processing',
            'provider' => $capabilities['provider'],
            'person_image_path' => $storedPerson['path'],
            'clothing_ids' => $clothingIds,
        ]);

        try {
            $primaryGarment = $clothes[0];
            $garmentImage = $primaryGarment->primaryImage ?? $primaryGarment->images()->first();
            if (! $garmentImage) {
                throw new \RuntimeException('Selected garment has no stored image.');
            }

            $personBytes = Storage::disk('local')->get($storedPerson['path']);
            $garmentBytes = Storage::disk($garmentImage->disk)->get($garmentImage->path);

            $request = Http::timeout((int) config('myfit.vton.timeout_seconds', 60));
            $apiKey = (string) config('myfit.vton.api_key', '');
            if ($apiKey !== '') {
                $request = $request->withToken($apiKey);
            }

            $response = $request
                ->attach('person_image', $personBytes, 'person.jpg')
                ->attach('garment_image', $garmentBytes, 'garment.png')
                ->post((string) config('myfit.vton.endpoint_url'), [
                    'category' => $primaryGarment->category?->garment_group ?? 'top',
                    'model' => config('myfit.vton.model_name', 'fashn-vton-1.5'),
                ]);

            if (! $response->successful()) {
                Log::warning('External VTON worker returned error', ['status' => $response->status(), 'job_id' => $job->id]);
                $job->update([
                    'status' => 'failed',
                    'error_code' => 'VTON_REMOTE_ERROR',
                    'error_message' => 'External GPU inference service returned HTTP '.$response->status().'.',
                    'processing_ms' => (int) round((microtime(true) - $startedAt) * 1000),
                ]);

                return $job->fresh();
            }

            $resultBytes = $response->body();
            $imageInfo = @getimagesizefromstring($resultBytes);
            if ($imageInfo === false) {
                throw new \RuntimeException('External VTON service did not return a valid image.');
            }

            $resultPath = "myfit/users/{$user->id}/tryon-results/".Str::uuid()->toString().'.png';
            Storage::disk('local')->put($resultPath, $resultBytes);

            $credit->increment('photo_tryon_used');
            $credit->update(['last_tryon_at' => now()]);

            $job->update([
                'status' => 'completed',
                'result_image_path' => $resultPath,
                'processing_ms' => (int) round((microtime(true) - $startedAt) * 1000),
            ]);
        } catch (\Throwable $e) {
            Log::error('Photo try-on processing error', ['job_id' => $job->id, 'error' => $e->getMessage()]);
            $job->update([
                'status' => 'unavailable',
                'error_code' => 'VTON_CONNECTION_FAILED',
                'error_message' => 'Could not reach the configured GPU try-on inference endpoint: '.$e->getMessage(),
                'processing_ms' => (int) round((microtime(true) - $startedAt) * 1000),
            ]);
        }

        return $job->fresh();
    }
}
