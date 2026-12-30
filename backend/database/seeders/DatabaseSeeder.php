<?php

namespace Database\Seeders;

use App\Directory;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        Directory::rows([['name' => 'Atelier Démo', 'email' => 'contact@example.org', 'priority' => 'B', 'categories' => ['Services']]], ['Services']);
    }
}
