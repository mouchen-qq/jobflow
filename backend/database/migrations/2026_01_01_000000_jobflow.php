<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('settings', function ($t) {
            $t->id();
            $t->text('data');
        });
        Schema::create('companies', function ($t) {
            $t->id();
            $t->string('name');
            $t->string('normalized')->unique();
            $t->string('domain')->nullable()->unique();
            $t->json('data');
            $t->timestamps();
        });
        Schema::create('categories', function ($t) {
            $t->id();
            $t->string('name');
            $t->string('normalized')->unique();
        });
        Schema::create('company_category', function ($t) {
            $t->foreignId('company_id')->constrained()->cascadeOnDelete();
            $t->foreignId('category_id')->constrained()->cascadeOnDelete();
            $t->primary(['company_id', 'category_id']);
        });
        Schema::create('cvs', function ($t) {
            $t->id();
            $t->string('name');
            $t->string('path');
            $t->boolean('favorite')->default(false);
        });
        Schema::create('applications', function ($t) {
            $t->id();
            $t->foreignId('company_id')->nullable()->constrained()->nullOnDelete();
            $t->foreignId('cv_id')->nullable()->constrained()->nullOnDelete();
            $t->string('company');
            $t->string('cv')->nullable();
            $t->string('recipient')->nullable();
            $t->text('subject');
            $t->text('body');
            $t->string('status')->default('À envoyer');
            $t->integer('days');
            $t->string('draft')->nullable();
            $t->string('thread')->nullable();
            $t->timestampTz('sent_at')->nullable();
            $t->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['applications', 'cvs', 'company_category', 'categories', 'companies', 'settings'] as $name) {
            Schema::dropIfExists($name);
        }
    }
};
