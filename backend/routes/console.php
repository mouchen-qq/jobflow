<?php

use App\Models\User;
use Illuminate\Support\Facades\Artisan;

Artisan::command('jobflow:password', function () {
    $password = $this->secret('Mot de passe local (12 caractères minimum)');
    if (strlen($password ?? '') < 12) {
        return $this->error('Mot de passe trop court');
    }
    User::updateOrCreate(['email' => 'local@localhost'], ['name' => 'Jobflow', 'password' => $password]);
    $this->info('Accès local configuré');
});
