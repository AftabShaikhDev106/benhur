<?php

namespace Tests\Feature;

use App\Models\Collection;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class OrphanedImagesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        Storage::fake('public');
    }

    private function file(string $path, int $ageHours = 400): string
    {
        Storage::disk('public')->put($path, 'x');
        touch(Storage::disk('public')->path($path), now()->subHours($ageHours)->getTimestamp());

        return '/storage/'.$path;
    }

    public function test_only_unreferenced_old_uploads_are_reported_and_deleted_with_force(): void
    {
        $main = $this->file('products/2026/12/main.webp');
        $extra = $this->file('products/2026/12/extra.webp');
        $deletedProduct = $this->file('products/2026/12/trashed.webp');
        $hero = $this->file('collections/2026/12/hero.webp');
        $home = $this->file('homepage/2026/12/hero.webp');
        $snapshot = $this->file('products/2026/11/sold.webp');
        $orphan = $this->file('products/2026/12/orphan.webp');
        $fresh = $this->file('products/2026/12/just-uploaded.webp', 2);
        $this->file('other/unrelated.webp'); // outside the upload folders: never touched

        [$a, $b] = Product::orderBy('id')->take(2)->get()->all();
        $a->update(['main_image' => $main, 'additional_images' => [$extra]]);
        $b->update(['main_image' => $deletedProduct]);
        $b->delete();
        Collection::first()->update(['hero_image' => $hero]);
        $doc = Setting::getValue(Setting::HOMEPAGE);
        $doc['hero']['desktopImage'] = $home;
        Setting::putValue(Setting::HOMEPAGE, $doc);
        Order::first()->items()->first()->update(['image' => $snapshot]);

        $this->artisan('benhur:prune-orphaned-images')
            ->expectsOutputToContain('products/2026/12/orphan.webp')
            ->expectsOutputToContain('Nothing deleted')
            ->assertExitCode(0);
        Storage::disk('public')->assertExists('products/2026/12/orphan.webp');

        $this->artisan('benhur:prune-orphaned-images', ['--force' => true])->expectsOutputToContain('Deleted 1')->assertExitCode(0);
        Storage::disk('public')->assertMissing('products/2026/12/orphan.webp');
        foreach (['products/2026/12/main.webp', 'products/2026/12/extra.webp', 'products/2026/12/trashed.webp', 'collections/2026/12/hero.webp',
            'homepage/2026/12/hero.webp', 'products/2026/11/sold.webp', 'products/2026/12/just-uploaded.webp', 'other/unrelated.webp'] as $kept) {
            Storage::disk('public')->assertExists($kept);
        }
        $this->artisan('benhur:prune-orphaned-images')->expectsOutputToContain('No orphaned uploads found.');
    }

    public function test_responsive_siblings_follow_their_original(): void
    {
        $kept = $this->file('products/2026/12/kept-full.webp');
        foreach ([480, 960, 1600] as $w) {
            $this->file("products/2026/12/kept-{$w}.webp");
            $this->file("products/2026/12/gone-{$w}.webp");
        }
        $this->file('products/2026/12/gone-full.webp');
        Product::orderBy('id')->first()->update(['main_image' => $kept]);

        $this->artisan('benhur:prune-orphaned-images', ['--force' => true])->expectsOutputToContain('Deleted 4')->assertExitCode(0);
        foreach ([480, 960, 1600] as $w) {
            Storage::disk('public')->assertExists("products/2026/12/kept-{$w}.webp");
            Storage::disk('public')->assertMissing("products/2026/12/gone-{$w}.webp");
        }
        Storage::disk('public')->assertExists('products/2026/12/kept-full.webp');
    }
}
