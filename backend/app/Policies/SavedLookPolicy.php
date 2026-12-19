<?php

namespace App\Policies;

use App\Models\SavedLook;
use App\Models\User;

class SavedLookPolicy
{
    public function view(User $user, SavedLook $savedLook): bool
    {
        return $user->id === $savedLook->user_id || $user->isAdmin();
    }

    public function update(User $user, SavedLook $savedLook): bool
    {
        return $user->id === $savedLook->user_id || $user->isAdmin();
    }

    public function delete(User $user, SavedLook $savedLook): bool
    {
        return $user->id === $savedLook->user_id || $user->isAdmin();
    }
}
