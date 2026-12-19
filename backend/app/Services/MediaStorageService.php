<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class MediaStorageService
{
    public function storeUploadedImage(UploadedFile $file, string $directory, string $disk = 'local'): array
    {
        $mime = $file->getMimeType() ?? $file->getClientMimeType() ?? 'application/octet-stream';
        $allowedMimes = config('myfit.media.allowed_mimes', ['image/jpeg', 'image/png', 'image/webp']);

        if (! in_array($mime, $allowedMimes, true)) {
            throw ValidationException::withMessages([
                'image' => ['Unsupported image format. Please upload JPEG, PNG, or WebP.'],
            ]);
        }

        $imageInfo = @getimagesize($file->getRealPath());
        if ($imageInfo === false) {
            throw ValidationException::withMessages([
                'image' => ['The uploaded file is not a valid image.'],
            ]);
        }

        [$width, $height] = $imageInfo;
        $this->assertDimensions($width, $height);

        $extension = match ($mime) {
            'image/png' => 'png',
            'image/webp' => 'webp',
            default => 'jpg',
        };

        $filename = Str::uuid()->toString().'.'.$extension;
        $path = trim($directory, '/').'/'.$filename;

        $contents = file_get_contents($file->getRealPath());
        Storage::disk($disk)->put($path, $contents);

        return [
            'disk' => $disk,
            'path' => $path,
            'original_filename' => $file->getClientOriginalName(),
            'mime_type' => $mime,
            'size_bytes' => $file->getSize() ?: strlen($contents),
            'width' => $width,
            'height' => $height,
            'has_transparency' => $mime === 'image/png' && $this->detectPngTransparency($contents),
        ];
    }

    public function storeDataUrlImage(string $dataUrl, string $directory, string $disk = 'local'): array
    {
        if (! preg_match('/^data:(image\/(?:png|jpeg|webp));base64,(.+)$/s', $dataUrl, $matches)) {
            throw ValidationException::withMessages([
                'image' => ['Invalid encoded image payload. Expected PNG, JPEG, or WebP data URL.'],
            ]);
        }

        $mime = $matches[1];
        $binary = base64_decode($matches[2], true);

        if ($binary === false || strlen($binary) === 0) {
            throw ValidationException::withMessages([
                'image' => ['Could not decode uploaded image bytes.'],
            ]);
        }

        $maxBytes = (int) config('myfit.media.max_upload_kb', 8192) * 1024;
        if (strlen($binary) > $maxBytes) {
            throw ValidationException::withMessages([
                'image' => ['Image exceeds the maximum allowed size of 8 MB.'],
            ]);
        }

        $imageInfo = @getimagesizefromstring($binary);
        if ($imageInfo === false) {
            throw ValidationException::withMessages([
                'image' => ['Decoded payload is not a valid image.'],
            ]);
        }

        [$width, $height] = $imageInfo;
        $this->assertDimensions($width, $height);

        $extension = match ($mime) {
            'image/png' => 'png',
            'image/webp' => 'webp',
            default => 'jpg',
        };

        $filename = Str::uuid()->toString().'.'.$extension;
        $path = trim($directory, '/').'/'.$filename;
        Storage::disk($disk)->put($path, $binary);

        return [
            'disk' => $disk,
            'path' => $path,
            'original_filename' => $filename,
            'mime_type' => $mime,
            'size_bytes' => strlen($binary),
            'width' => $width,
            'height' => $height,
            'has_transparency' => $mime === 'image/png' && $this->detectPngTransparency($binary),
        ];
    }

    public function deleteIfExists(string $disk, string $path): void
    {
        if ($path !== '' && Storage::disk($disk)->exists($path)) {
            Storage::disk($disk)->delete($path);
        }
    }

    private function assertDimensions(int $width, int $height): void
    {
        $min = (int) config('myfit.media.min_dimension', 120);
        $max = (int) config('myfit.media.max_dimension', 6000);

        if ($width < $min || $height < $min || $width > $max || $height > $max) {
            throw ValidationException::withMessages([
                'image' => ["Image dimensions must be between {$min}px and {$max}px."],
            ]);
        }
    }

    private function detectPngTransparency(string $binary): bool
    {
        if (strlen($binary) < 26 || substr($binary, 0, 8) !== "\x89PNG\r\n\x1a\n") {
            return false;
        }

        $colorType = ord($binary[25]);
        if (in_array($colorType, [4, 6], true)) {
            return true;
        }

        return str_contains($binary, 'tRNS');
    }
}
