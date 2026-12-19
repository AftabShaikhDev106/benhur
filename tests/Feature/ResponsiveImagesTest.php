<?php

namespace Tests\Feature;

use App\Services\ResponsiveImages;
use Illuminate\Support\Facades\File;
use Tests\TestCase;

/** Audit D2: responsive variants exist for every bundled image and the manifest only names real files. */
class ResponsiveImagesTest extends TestCase
{
    private string $dir;

    protected function setUp(): void
    {
        parent::setUp();
        $this->dir = sys_get_temp_dir().'/benhur-responsive-'.uniqid();
        File::makeDirectory($this->dir.'/src', 0755, true);
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->dir);
        parent::tearDown();
    }

    private function jpeg(string $name, int $w, int $h): void
    {
        $img = imagecreatetruecolor($w, $h);
        imagefill($img, 0, 0, imagecolorallocate($img, 200, 180, 150));
        imagejpeg($img, "{$this->dir}/src/{$name}.jpg", 95);
    }

    private function images(): ResponsiveImages
    {
        return new ResponsiveImages("{$this->dir}/src", "{$this->dir}/out", "{$this->dir}/manifest.json");
    }

    public function test_generates_widths_below_the_original_plus_the_original(): void
    {
        $this->jpeg('wide', 1376, 768);
        $this->jpeg('small', 600, 800);
        $this->images()->generate();

        $manifest = json_decode(file_get_contents("{$this->dir}/manifest.json"), true);
        $this->assertSame(['/images/small.jpg' => [480, 600], '/images/wide.jpg' => [480, 960, 1376]], $manifest);
        foreach ($manifest as $src => $widths) {
            foreach ($widths as $w) {
                $file = "{$this->dir}/out/".pathinfo($src, PATHINFO_FILENAME)."-{$w}.jpg";
                [$actualW] = getimagesize($file);
                $this->assertSame($w, $actualW, basename($file));
            }
        }
        $this->assertSame([], $this->images()->stale());
    }

    public function test_check_detects_changed_new_and_removed_sources(): void
    {
        $this->jpeg('a', 900, 1200);
        $this->jpeg('b', 900, 1200);
        $this->images()->generate();

        $this->jpeg('a', 900, 1100); // content changed
        $this->jpeg('c', 900, 1200); // new
        unlink("{$this->dir}/src/b.jpg"); // removed
        $this->assertEqualsCanonicalizing(['a.jpg', 'c.jpg', 'b.jpg (removed)'], $this->images()->stale());

        $this->images()->generate();
        $this->assertSame([], $this->images()->stale());
        $this->assertFileDoesNotExist("{$this->dir}/out/b-480.jpg", 'variants of removed sources are deleted');
    }

    public function test_committed_variants_match_the_bundled_images(): void
    {
        $this->artisan('benhur:image-variants --check')->assertExitCode(0);
        $manifest = json_decode(file_get_contents(resource_path('js/data/imageVariants.json')), true);
        $this->assertNotEmpty($manifest);
        foreach ($manifest as $src => $widths) {
            $this->assertFileExists(public_path(ltrim($src, '/')));
            foreach ($widths as $w) {
                $this->assertFileExists(public_path('images/responsive/'.pathinfo($src, PATHINFO_FILENAME)."-{$w}.jpg"));
            }
        }
    }
}
