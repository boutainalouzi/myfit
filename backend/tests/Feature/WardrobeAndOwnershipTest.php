<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class WardrobeAndOwnershipTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        Storage::fake('public');
        $this->seed(DatabaseSeeder::class);
    }

    public function test_user_can_upload_filter_favorite_and_isolate_private_clothing(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();
        $category = Category::where('slug', 'jackets')->firstOrFail();

        $file = UploadedFile::fake()->image('blazer.png', 400, 500);

        $create = $this->actingAs($owner)->post('/api/clothes', [
            'category_id' => $category->id,
            'name' => 'Noir Double-Breasted Blazer',
            'color' => 'Black',
            'color_hex' => '#111111',
            'brand' => 'Atelier',
            'size' => 'S',
            'image' => $file,
        ]);

        $create->assertCreated()
            ->assertJsonPath('item.name', 'Noir Double-Breasted Blazer');

        $clothingId = $create->json('item.id');
        $imageId = $create->json('item.primary_image.id');

        // Owner can filter and favorite
        $this->actingAs($owner)
            ->getJson('/api/clothes?search=Double-Breasted&color=Black')
            ->assertOk()
            ->assertJsonCount(1, 'items');

        $this->actingAs($owner)
            ->postJson("/api/favorites/{$clothingId}/toggle")
            ->assertOk()
            ->assertJsonPath('is_favorited', true);

        // Other user MUST NOT access owner's private clothing or private media
        $this->actingAs($otherUser)->getJson("/api/clothes/{$clothingId}")->assertForbidden();
        $this->actingAs($otherUser)->putJson("/api/clothes/{$clothingId}", ['name' => 'Hacked'])->assertForbidden();
        $this->actingAs($otherUser)->deleteJson("/api/clothes/{$clothingId}")->assertForbidden();
        $this->actingAs($otherUser)->get("/api/media/clothing-images/{$imageId}")->assertForbidden();

        // Owner can access private media and delete
        $this->actingAs($owner)->get("/api/media/clothing-images/{$imageId}")->assertOk();
        $this->actingAs($owner)->deleteJson("/api/clothes/{$clothingId}")->assertOk();
    }
}
