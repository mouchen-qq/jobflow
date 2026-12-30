<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('companies', fn ($t) => $t->boolean('disabled')->default(false));
        DB::statement("CREATE UNIQUE INDEX companies_email_unique ON companies ((NULLIF(lower(trim(data->>'email')), '')))");
    }

    public function down(): void
    {
        DB::statement('DROP INDEX companies_email_unique');
        Schema::table('companies', fn ($t) => $t->dropColumn('disabled'));
    }
};
