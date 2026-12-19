<?php

namespace App\Services;

use Illuminate\Support\Facades\Storage;

class CatalogAssetGenerator
{
    /**
     * Generates clean transparent-background luxury garment PNG assets using PHP GD
     * for the built-in curated catalog so the AR mirror works immediately.
     */
    public function generateIfMissing(string $slug, string $group, string $hexColor): string
    {
        $relativePath = "catalog/{$slug}.png";
        if (Storage::disk('public')->exists($relativePath) && function_exists('imagecreatetruecolor')) {
            return $relativePath;
        }

        if (! function_exists('imagecreatetruecolor')) {
            return $relativePath;
        }

        $w = 520;
        $h = 620;
        $img = imagecreatetruecolor($w, $h);
        imagesavealpha($img, true);
        imagealphablending($img, false);
        $transparent = imagecolorallocatealpha($img, 0, 0, 0, 127);
        imagefill($img, 0, 0, $transparent);
        imagealphablending($img, true);

        [$r, $g, $b] = $this->hexToRgb($hexColor);
        $base = imagecolorallocatealpha($img, $r, $g, $b, 4);
        $shade = imagecolorallocatealpha($img, max(0, $r - 28), max(0, $g - 28), max(0, $b - 28), 4);
        $highlight = imagecolorallocatealpha($img, min(255, $r + 22), min(255, $g + 22), min(255, $b + 22), 4);
        $seam = imagecolorallocatealpha($img, max(0, $r - 45), max(0, $g - 45), max(0, $b - 45), 25);

        switch ($group) {
            case 'top':
            case 'outerwear':
                $isJacket = $group === 'outerwear';
                // Torso silhouette
                $torso = $isJacket
                    ? [145, 75, 375, 75, 395, 520, 125, 520]
                    : [155, 80, 365, 80, 380, 465, 140, 465];
                imagefilledpolygon($img, $torso, $base);
                // Sleeves
                imagefilledpolygon($img, [145, 75, 45, 295, 105, 315, 165, 175], $shade);
                imagefilledpolygon($img, [375, 75, 475, 295, 415, 315, 355, 175], $shade);
                // Center lapel / neckline detail
                imagefilledpolygon($img, [215, 75, 260, 160, 305, 75], $isJacket ? $transparent : $highlight);
                if ($isJacket) {
                    imageline($img, 260, 160, 260, 520, $seam);
                    imagefilledellipse($img, 245, 290, 14, 14, $seam);
                    imagefilledellipse($img, 245, 355, 14, 14, $seam);
                }
                break;

            case 'bottom':
                $isSkirt = str_contains($slug, 'skirt');
                if ($isSkirt) {
                    imagefilledpolygon($img, [155, 70, 365, 70, 410, 480, 110, 480], $base);
                    imagefilledrectangle($img, 155, 70, 365, 96, $shade);
                } else {
                    // Waistband + two tailored trouser legs
                    imagefilledrectangle($img, 145, 70, 375, 115, $shade);
                    imagefilledpolygon($img, [145, 115, 255, 115, 245, 575, 130, 575], $base);
                    imagefilledpolygon($img, [265, 115, 375, 115, 390, 575, 275, 575], $base);
                    imageline($img, 195, 135, 188, 560, $highlight);
                    imageline($img, 325, 135, 332, 560, $highlight);
                }
                break;

            case 'dress':
                imagefilledpolygon($img, [175, 75, 345, 75, 360, 240, 425, 565, 95, 565, 160, 240], $base);
                imagefilledrectangle($img, 160, 232, 360, 252, $shade);
                imagefilledellipse($img, 260, 75, 95, 52, $transparent);
                break;

            case 'footwear':
                // Pair of minimalist shoes/heels
                imagefilledpolygon($img, [80, 340, 185, 340, 230, 445, 70, 445], $base);
                imagefilledpolygon($img, [290, 340, 395, 340, 440, 445, 280, 445], $base);
                imagefilledrectangle($img, 70, 445, 230, 470, $shade);
                imagefilledrectangle($img, 280, 445, 440, 470, $shade);
                break;

            case 'bag':
                // Structured luxury tote
                imagearc($img, 260, 210, 140, 170, 180, 360, $shade);
                imagearc($img, 260, 210, 134, 164, 180, 360, $shade);
                imagefilledpolygon($img, [120, 215, 400, 215, 420, 490, 100, 490], $base);
                imagefilledrectangle($img, 120, 215, 400, 250, $shade);
                imagefilledrectangle($img, 244, 242, 276, 262, $highlight);
                break;

            default:
                // Sunglasses / accessory
                imagefilledrectangle($img, 85, 245, 235, 325, $base);
                imagefilledrectangle($img, 285, 245, 435, 325, $base);
                imagefilledrectangle($img, 235, 265, 285, 278, $shade);
                imagefilledrectangle($img, 102, 260, 218, 310, $shade);
                imagefilledrectangle($img, 302, 260, 418, 310, $shade);
                break;
        }

        ob_start();
        imagepng($img);
        $pngData = ob_get_clean();
        imagedestroy($img);

        Storage::disk('public')->put($relativePath, $pngData);

        return $relativePath;
    }

    /**
     * @return array{0:int,1:int,2:int}
     */
    private function hexToRgb(string $hex): array
    {
        $hex = ltrim($hex, '#');
        if (strlen($hex) !== 6) {
            return [28, 28, 28];
        }

        return [
            hexdec(substr($hex, 0, 2)),
            hexdec(substr($hex, 2, 2)),
            hexdec(substr($hex, 4, 2)),
        ];
    }
}
