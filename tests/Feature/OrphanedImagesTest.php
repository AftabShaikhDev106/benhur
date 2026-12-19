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

    public function test_all_files_of_an_upload_are_kept_or_pruned_together(): void
    {
        $u = fn (string $id) => "products/2026/12/{$id}0000-0000-4000-8000-000000000000";
        $files = fn (string $id) => ["{$u($id)}-full-1800.webp", "{$u($id)}-480.webp", "{$u($id)}-960.webp", "{$u($id)}-1600.webp"];
        foreach (['aaaa', 'bbbb', 'cccc'] as $id) {
            foreach ($files($id) as $f) {
                $this->file($f);
            }
        }
        // aaaa referenced by its full image, bbbb only by a sibling (e.g. a pasted -960 URL), cccc not at all.
        [$a, $b] = Product::orderBy('id')->take(2)->get()->all();
        $a->update(['main_image' => '/storage/'.$files('aaaa')[0]]);
        $b->update(['main_image' => '/storage/'.$files('bbbb')[2]]);

        $this->artisan('benhur:prune-orphaned-images', ['--force' => true])->expectsOutputToContain('Deleted 4')->assertExitCode(0);
        foreach ([...$files('aaaa'), ...$files('bbbb')] as $f) {
            Storage::disk('public')->assertExists($f);
        }
        foreach ($files('cccc') as $f) {
            Storage::disk('public')->assertMissing($f);
        }
    }
}
