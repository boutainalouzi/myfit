<?php

namespace App\Policies;

use App\Models\Clothing;
use App\Models\User;

class ClothingPolicy
{
    public function view(?User $user, Clothing $clothing): bool
    {
        if ($clothing->is_public_catalog && ! $clothing->is_moderated_hidden) {
            return true;
        }

        if (! $user) {
            return false;
        }

        return $user->id === $clothing->user_id || $user->isAdmin();
    }

    public function update(User $user, Clothing $clothing): bool
    {
        return $user->id === $clothing->user_id || $user->isAdmin();
    }

    public function delete(User $user, Clothing $clothing): bool
    {
        return $user->id === $clothing->user_id || $user->isAdmin();
    }
}
