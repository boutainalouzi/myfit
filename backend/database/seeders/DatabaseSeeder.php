<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Clothing;
use App\Models\ClothingImage;
use App\Models\Plan;
use App\Models\User;
use App\Services\CatalogAssetGenerator;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->seedPlans();
        $categories = $this->seedCategories();

        $admin = User::updateOrCreate(
            ['email' => 'atelier-admin@myfitar.test'],
            [
                'name' => 'Maison Curator',
                'password' => Hash::make('AtelierAdmin2026!'),
                'role' => 'admin',
                'is_active' => true,
                'email_verified_at' => now(),
                'bio' => 'MYFIT AR Editorial Curator & Administrator',
            ]
        );

        User::updateOrCreate(
            ['email' => 'camille@myfitar.test'],
            [
                'name' => 'Camille Laurent',
                'password' => Hash::make('AtelierStyle2026!'),
                'role' => 'user',
                'is_active' => true,
                'height_cm' => 172,
                'style_preferences' => ['Minimalist', 'Monochrome', 'Tailored'],
                'email_verified_at' => now(),
                'bio' => 'Parisian minimalist wardrobe & evening tailoring.',
            ]
        );

        $this->seedCuratedCatalog($admin, $categories);
    }

    private function seedPlans(): void
    {
        Plan::updateOrCreate(
            ['code' => 'free'],
            [
                'name' => 'Atelier Free',
                'price_usd' => 0.00,
                'currency' => 'USD',
                'billing_interval' => 'none',
                'wardrobe_limit' => 25,
                'outfit_limit' => 5,
                'saved_looks_limit' => 10,
                'monthly_photo_tryon_credits' => 2,
                'allows_multi_item_outfits' => false,
                'features' => [
                    'Live AR Virtual Mirror access',
                    'Up to 25 personal wardrobe garments',
                    'Try individual pieces or 2-piece pairings',
                    'Save up to 10 looks in My Looks',
                    '2 monthly Photo Try-On credits',
                ],
                'is_active' => true,
            ]
        );

        Plan::updateOrCreate(
            ['code' => 'premium'],
            [
                'name' => 'MYFIT AR Premium',
                'price_usd' => 0.99,
                'currency' => 'USD',
                'billing_interval' => 'month',
                'wardrobe_limit' => 500,
                'outfit_limit' => 200,
                'saved_looks_limit' => 500,
                'monthly_photo_tryon_credits' => 30,
                'allows_multi_item_outfits' => true,
                'features' => [
                    'Full multi-item Outfit Builder (up to 12 layers)',
                    'Combine tops, outerwear, trousers, footwear, bags & accessories',
                    'Up to 500 wardrobe items & 200 saved outfits',
                    'Up to 500 high-resolution saved looks',
                    '30 monthly Photo Try-On credits (when GPU worker active)',
                ],
                'is_active' => true,
            ]
        );
    }

    /**
     * @return array<string, Category>
     */
    private function seedCategories(): array
    {
        $defs = [
            ['T-shirts', 't-shirts', 'top', 20, 1],
            ['Shirts', 'shirts', 'top', 20, 2],
            ['Tricots', 'tricots', 'top', 22, 3],
            ['Sweaters', 'sweaters', 'top', 24, 4],
            ['Jackets', 'jackets', 'outerwear', 30, 5],
            ['Coats', 'coats', 'outerwear', 32, 6],
            ['Jeans', 'jeans', 'bottom', 10, 7],
            ['Trousers', 'trousers', 'bottom', 10, 8],
            ['Shorts', 'shorts', 'bottom', 10, 9],
            ['Skirts', 'skirts', 'bottom', 12, 10],
            ['Dresses', 'dresses', 'dress', 15, 11],
            ['Sneakers', 'sneakers', 'footwear', 5, 12],
            ['Shoes', 'shoes', 'footwear', 5, 13],
            ['Boots', 'boots', 'footwear', 5, 14],
            ['Bags', 'bags', 'bag', 35, 15],
            ['Accessories', 'accessories', 'accessory', 40, 16],
        ];

        $map = [];
        foreach ($defs as [$name, $slug, $group, $layer, $order]) {
            $map[$slug] = Category::updateOrCreate(
                ['slug' => $slug],
                [
                    'name' => $name,
                    'garment_group' => $group,
                    'fitting_layer' => $layer,
                    'sort_order' => $order,
                    'is_active' => true,
                ]
            );
        }

        return $map;
    }

    /**
     * @param  array<string, Category>  $categories
     */
    private function seedCuratedCatalog(User $admin, array $categories): void
    {
        $generator = app(CatalogAssetGenerator::class);

        $pieces = [
            ['noir-tailored-blazer', 'jackets', 'Noir Structured Wool Blazer', 'Obsidian Black', '#141414', 'Atelier Noir', 'M', 'outerwear'],
            ['ivory-silk-blouse', 'shirts', 'Ivory Crêpe de Chine Blouse', 'Soft Ivory', '#EFECE6', 'Maison Claire', 'S', 'top'],
            ['cashmere-tricot-noir', 'tricots', 'Fine Gauge Cashmere Tricot', 'Charcoal', '#2B2B2B', 'Atelier Noir', 'M', 'top'],
            ['pleated-wool-trousers', 'trousers', 'High-Waist Pleated Wool Trousers', 'Midnight Slate', '#1C1D21', 'Vespera', 'M', 'bottom'],
            ['tailored-midi-skirt', 'skirts', 'Architectural Midi Skirt', 'Warm Taupe', '#8B8378', 'Maison Claire', 'S', 'bottom'],
            ['noir-column-dress', 'dresses', 'Noir Bias-Cut Column Dress', 'Deep Black', '#111111', 'Atelier Noir', 'S', 'dress'],
            ['camel-trench-coat', 'coats', 'Double-Breasted Wool Coat', 'Camel', '#A68967', 'Vespera', 'M', 'outerwear'],
            ['sculpted-leather-heels', 'shoes', 'Sculpted Leather Slingbacks', 'Black', '#181818', 'Maison Claire', '38', 'footwear'],
            ['structured-atelier-tote', 'bags', 'Structured Calfskin Atelier Tote', 'Espresso', '#2E2622', 'Atelier Noir', 'One Size', 'bag'],
            ['acetate-editorial-frames', 'accessories', 'Geometric Acetate Sunglasses', 'Jet Black', '#121212', 'Vespera', 'One Size', 'accessory'],
        ];

        foreach ($pieces as [$slug, $catSlug, $name, $color, $hex, $brand, $size, $group]) {
            $category = $categories[$catSlug];
            $clothing = Clothing::updateOrCreate(
                ['user_id' => $admin->id, 'name' => $name],
                [
                    'category_id' => $category->id,
                    'color' => $color,
                    'color_hex' => $hex,
                    'brand' => $brand,
                    'size' => $size,
                    'notes' => 'Curated MYFIT AR editorial collection piece.',
                    'is_public_catalog' => true,
                    'is_moderated_hidden' => false,
                ]
            );

            $path = $generator->generateIfMissing($slug, $group, $hex);
            ClothingImage::updateOrCreate(
                ['clothing_id' => $clothing->id, 'is_primary' => true],
                [
                    'disk' => 'public',
                    'path' => $path,
                    'original_filename' => "{$slug}.png",
                    'mime_type' => 'image/png',
                    'size_bytes' => 12000,
                    'width' => 520,
                    'height' => 620,
                    'has_transparency' => true,
                    'variant_color' => $color,
                ]
            );
        }
    }
}
