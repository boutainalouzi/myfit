<?php

namespace Tests\Feature;

use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthAndProfileTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_user_can_register_login_update_profile_and_logout(): void
    {
        $register = $this->postJson('/api/auth/register', [
            'name' => 'Elena Rostova',
            'email' => 'elena@example.com',
            'password' => 'LuxuryFit2026',
            'password_confirmation' => 'LuxuryFit2026',
        ]);

        $register->assertCreated()
            ->assertJsonPath('user.email', 'elena@example.com')
            ->assertJsonPath('billing.plan.code', 'free');

        $token = $register->json('token');

        $me = $this->withToken($token)->getJson('/api/auth/me');
        $me->assertOk()->assertJsonPath('user.name', 'Elena Rostova');

        $update = $this->withToken($token)->putJson('/api/auth/profile', [
            'height_cm' => 175,
            'bio' => 'Minimalist tailoring collector.',
            'preferred_camera' => 'environment',
        ]);
        $update->assertOk()
            ->assertJsonPath('user.height_cm', 175)
            ->assertJsonPath('user.preferred_camera', 'environment');

        $this->withToken($token)->postJson('/api/auth/logout')->assertOk();

        $badLogin = $this->postJson('/api/auth/login', [
            'email' => 'elena@example.com',
            'password' => 'WrongPass123',
        ]);
        $badLogin->assertUnauthorized();
    }
}
