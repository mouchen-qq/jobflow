<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Application extends Model
{
    protected $guarded = [];

    protected $casts = ['sent_at' => 'datetime'];

    public function cvFile()
    {
        return $this->belongsTo(Cv::class, 'cv_id');
    }

    public function companyRecord()
    {
        return $this->belongsTo(Company::class, 'company_id');
    }
}
