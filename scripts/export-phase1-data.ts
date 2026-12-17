/**
 * Exports the Phase 1 mock dataset (resources/js/data) to
 * database/seeders/data/phase1.json for the Laravel seeder.
 * Run: npm run data:export
 */
import { writeFileSync } from 'node:fs';
import { MOCK_COLLECTIONS } from '../resources/js/data/mockCollections';
import { MOCK_CUSTOMERS } from '../resources/js/data/mockCustomers';
import { MOCK_HOMEPAGE_CONFIG } from '../resources/js/data/mockHomepage';
import { MOCK_ORDERS } from '../resources/js/data/mockOrders';
import { MOCK_PRODUCTS } from '../resources/js/data/mockProducts';
import { MOCK_SETTINGS } from '../resources/js/data/mockSettings';

const out = process.argv[2] ?? 'database/seeders/data/phase1.json';
writeFileSync(
  out,
  JSON.stringify(
    {
      collections: MOCK_COLLECTIONS,
      products: MOCK_PRODUCTS,
      customers: MOCK_CUSTOMERS,
      orders: MOCK_ORDERS,
      homepage: MOCK_HOMEPAGE_CONFIG,
      settings: MOCK_SETTINGS,
    },
    null,
    2,
  ) + '\n',
);
console.log(`Wrote ${out}`);
