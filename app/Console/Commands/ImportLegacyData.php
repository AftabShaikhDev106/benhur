<?php

namespace App\Console\Commands;

use App\Actions\Legacy\ImportLegacyStorefrontData;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

/**
 * Imports Phase 1 data from a JSON file. Accepts either the seed fixture shape
 * ({collections, products, customers, orders, homepage, settings}) or a raw
 * browser localStorage dump keyed by `maison_benhur_v2_*` (values may be JSON strings).
 */
class ImportLegacyData extends Command
{
    protected $signature = 'benhur:import-legacy
        {path : JSON file to import}
        {--overwrite-settings : Replace existing store/homepage settings}
        {--dry-run : Validate and report without committing}';

    protected $description = 'Import Phase 1 (localStorage/mock) storefront data into PostgreSQL';

    private const KEY_MAP = [
        'maison_benhur_v2_collections' => 'collections',
        'maison_benhur_v2_products' => 'products',
        'maison_benhur_v2_customers' => 'customers',
        'maison_benhur_v2_orders' => 'orders',
        'maison_benhur_v2_homepage' => 'homepage',
        'maison_benhur_v2_settings' => 'settings',
    ];

    public function handle(ImportLegacyStorefrontData $import): int
    {
        $path = $this->argument('path');
        if (! is_file($path)) {
            $this->error("File not found: {$path}");

            return self::FAILURE;
        }

        $raw = json_decode(file_get_contents($path), true);
        if (! is_array($raw)) {
            $this->error('File is not valid JSON.');

            return self::FAILURE;
        }
        $data = $this->normalise($raw);

        // Keep a copy of the exact input alongside the import for traceability.
        $backup = 'legacy-backups/'.now()->format('Ymd_His_u').'_'.basename($path);
        Storage::disk('local')->put($backup, file_get_contents($path));
        $this->line("Input archived to storage/app/private/{$backup}");

        $report = null;
        try {
            \DB::transaction(function () use ($import, $data, &$report) {
                $report = $import->handle($data, (bool) $this->option('overwrite-settings'));
                if ($this->option('dry-run')) {
                    throw new DryRunRollback;
                }
            });
        } catch (DryRunRollback) {
            $this->warn('Dry run: all changes rolled back.');
        }

        $this->table(['Result', 'Entity', 'Count'], collect(['created', 'updated'])
            ->flatMap(fn ($b) => collect($report[$b])->map(fn ($n, $k) => [$b, $k, $n]))
            ->values()->all());
        foreach ($report['skipped'] as $line) {
            $this->error("SKIPPED {$line}");
        }
        foreach ($report['warnings'] as $line) {
            $this->warn("WARN {$line}");
        }

        return $report['skipped'] === [] ? self::SUCCESS : self::FAILURE;
    }

    private function normalise(array $raw): array
    {
        $hasStorageKeys = array_intersect(array_keys($raw), array_keys(self::KEY_MAP)) !== [];
        if (! $hasStorageKeys) {
            return $raw;
        }
        $data = [];
        foreach (self::KEY_MAP as $storageKey => $key) {
            if (! array_key_exists($storageKey, $raw)) {
                continue;
            }
            $value = $raw[$storageKey];
            $data[$key] = is_string($value) ? json_decode($value, true) : $value;
        }

        return $data;
    }
}

final class DryRunRollback extends \RuntimeException {}
