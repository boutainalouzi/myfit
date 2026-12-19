<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Clothing;
use App\Models\PhotoTryonJob;
use App\Services\MediaStorageService;
use App\Services\VirtualTryOnService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class PhotoTryonController extends Controller
{
    public function __construct(
        private readonly VirtualTryOnService $vton,
        private readonly MediaStorageService $media,
    ) {}

    public function capabilities(): JsonResponse
    {
        return response()->json($this->vton->getCapabilities());
    }

    public function index(Request $request): JsonResponse
    {
        $jobs = $request->user()
            ->photoTryonJobs()
            ->latest()
            ->take(20)
            ->get()
            ->map(fn (PhotoTryonJob $job) => $this->serializeJob($job));

        return response()->json(['jobs' => $jobs]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'person_image' => ['required', 'file', 'max:8192'],
            'clothing_ids' => ['required', 'array', 'min:1', 'max:6'],
            'clothing_ids.*' => ['required', 'integer', 'exists:clothes,id'],
        ]);

        $clothes = Clothing::with(['category', 'images', 'primaryImage'])
            ->whereIn('id', $validated['clothing_ids'])
            ->get();

        foreach ($clothes as $clothing) {
            Gate::authorize('view', $clothing);
        }

        $job = $this->vton->submitPhotoTryon($user, $request->file('person_image'), $clothes->all());

        if ($job->status === 'unavailable') {
            return response()->json([
                'message' => $job->error_message,
                'code' => $job->error_code,
                'job' => $this->serializeJob($job),
            ], 503);
        }

        if ($job->status === 'failed') {
            return response()->json([
                'message' => $job->error_message,
                'code' => $job->error_code,
                'job' => $this->serializeJob($job),
            ], 502);
        }

        return response()->json([
            'message' => 'Photo Virtual Try-On completed.',
            'job' => $this->serializeJob($job),
        ], 201);
    }

    public function destroy(Request $request, PhotoTryonJob $photoTryonJob): JsonResponse
    {
        if ($photoTryonJob->user_id !== $request->user()->id && ! $request->user()->isAdmin()) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        $this->media->deleteIfExists('local', $photoTryonJob->person_image_path);
        if ($photoTryonJob->result_image_path) {
            $this->media->deleteIfExists('local', $photoTryonJob->result_image_path);
        }

        $photoTryonJob->delete();

        return response()->json(['message' => 'Try-on job and associated private photos deleted.']);
    }

    private function serializeJob(PhotoTryonJob $job): array
    {
        return [
            'id' => $job->id,
            'status' => $job->status,
            'provider' => $job->provider,
            'clothing_ids' => $job->clothing_ids,
            'error_code' => $job->error_code,
            'error_message' => $job->error_message,
            'processing_ms' => $job->processing_ms,
            'result_url' => $job->result_image_path ? url('/api/media/tryon-results/'.$job->id) : null,
            'created_at' => $job->created_at?->toIso8601String(),
        ];
    }
}
