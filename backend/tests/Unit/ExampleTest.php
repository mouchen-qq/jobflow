<?php

namespace Tests\Unit;

use App\Directory;
use PHPUnit\Framework\TestCase;

class ExampleTest extends TestCase
{
    public function test_normalization(): void
    {
        $this->assertSame('ecolepro', Directory::key(' École-Pro. '));
    }
}
