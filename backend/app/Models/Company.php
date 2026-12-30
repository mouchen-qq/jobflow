<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Company extends Model
{
    protected $guarded = [];

    protected $casts = ['data' => 'array'];

    public function categories()
    {
        return $this->belongsToMany(Category::class, 'company_category');
    }

    public function applications()
    {
        return $this->hasMany(Application::class);
    }
}
