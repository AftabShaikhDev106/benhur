<?php

namespace Database\Seeders;

use App\Actions\Legacy\ImportLegacyStorefrontData;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    /**
     * Seeds the Phase 1 dataset (repeatable: records are matched on legacy ids).
     * Development credentials are created only in local/testing environments.
     */
    public function run(): void
    {
        $data = json_decode(file_get_contents(database_path('seeders/data/phase1.json')), true, flags: JSON_THROW_ON_ERROR);
        $report = app(ImportLegacyStorefrontData::class)->handle($data);

        foreach ($report['skipped'] as $line) {
            $this->command?->warn("Skipped: {$line}");
        }

        if (app()->environment(['local', 'testing'])) {
            $this->seedDevelopmentAccounts();
        }
    }

    private function seedDevelopmentAccounts(): void
    {
        $admin = User::query()->firstOrNew(['email' => 'atelier-admin@maisonbenhur.example']);
        $admin->forceFill([
            'first_name' => 'Henri',
            'last_name' => 'Benhur',
            'role' => User::ROLE_ADMIN,
            'password' => $admin->password ?? Hash::make('password'),
        ])->save();

        // Phase 1 demo customer gets a known local password so the account area can be exercised.
        User::query()->where('legacy_id', 'cust-01')->whereNull('password')
            ->update(['password' => Hash::make('password')]);

        $this->command?->info('Local accounts: atelier-admin@maisonbenhur.example / password (admin), camille.laurent@example.com / password (customer)');
    }
}
