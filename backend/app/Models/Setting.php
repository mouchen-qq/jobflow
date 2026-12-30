<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Setting extends Model
{
    protected $guarded = [];

    public $timestamps = false;

    protected $hidden = ['data'];

    protected $casts = ['data' => 'encrypted:array'];
}
