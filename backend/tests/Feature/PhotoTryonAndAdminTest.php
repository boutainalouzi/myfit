<?php

namespace Tests\Feature;

use App\Models\Clothing;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class PhotoTryonAndAdminTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        Storage::fake('public');
        $this->seed(DatabaseSeeder::class);
    }

    public function test_photo_tryon_reports_honest_unavailable_when_unconfigured_and_processes_when_worker_responds(): void
    {
        $user = User::factory()->create();
        $garment = Clothing::where('is_public_catalog', true)->firstOrFail();

        // Unconfigured -> honest 503, zero credits consumed
        config(['myfit.vton.provider' => 'none', 'myfit.vton.endpoint_url' => '']);

        $res = $this->actingAs($user)->post('/api/tryon/photo', [
            'person_image' => UploadedFile::fake()->image('person.jpg', 500, 700),
            'clothing_ids' => [$garment->id],
        ]);
        $res->assertStatus(503)
            ->assertJsonPath('code', 'VTON_PROVIDER_UNCONFIGURED');

        $this->assertDatabaseHas('usage_credits', [
            'user_id' => $user->id,
            'photo_tryon_used' => 0,
        ]);

        // Configured external GPU worker -> stores real generated image and consumes 1 credit
        config([
            'myfit.vton.provider' => 'external_http',
            'myfit.vton.endpoint_url' => 'https://vton-gpu.example.com/infer',
        ]);

        $fakeResult = UploadedFile::fake()->image('result.png', 512, 640);
        $fakePng = $fakeResult->getContent();
        Http::fake([
            'https://vton-gpu.example.com/infer' => Http::response($fakePng, 200, ['Content-Type' => 'image/png']),
        ]);

        $okRes = $this->actingAs($user)->post('/api/tryon/photo', [
            'person_image' => UploadedFile::fake()->image('person2.jpg', 500, 700),
            'clothing_ids' => [$garment->id],
        ]);
        $okRes->assertCreated()->assertJsonPath('job.status', 'completed');

        $this->assertDatabaseHas('usage_credits', [
            'user_id' => $user->id,
            'photo_tryon_used' => 1,
        ]);
    }

    public function test_admin_routes_require_admin_role(): void
    {
        $regularUser = User::factory()->create(['role' => 'user']);
        $admin = User::where('role', 'admin')->firstOrFail();

        $this->actingAs($regularUser)->getJson('/api/admin/overview')->assertForbidden();

        $this->actingAs($admin)->getJson('/api/admin/overview')
            ->assertOk()
            ->assertJsonStructure(['metrics' => ['total_users', 'total_clothes', 'total_revenue_usd']]);

        $this->actingAs($admin)->postJson("/api/admin/users/{$regularUser->id}/toggle-active")
            ->assertOk()
            ->assertJsonPath('user.is_active', false);

        $this->assertDatabaseHas('admin_logs', [
            'admin_user_id' => $admin->id,
            'action' => 'user.toggle_active',
        ]);
    }
}
