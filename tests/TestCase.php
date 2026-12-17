<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        // Feature tests assert Inertia responses, not compiled assets: don't
        // require `npm run build` (public/build/manifest.json) to run them.
        $this->withoutVite();
    }
}
