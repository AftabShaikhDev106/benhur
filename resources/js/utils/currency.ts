import type { CurrencyCode } from '@/types';

export const DEFAULT_CURRENCY: CurrencyCode = 'INR';

export interface CurrencyConfig {
  code: CurrencyCode;
  locale: string;
  symbol: string;
  label: string;
}

export const CURRENCY_CONFIGS: Record<CurrencyCode, CurrencyConfig> = {
  INR: {
    code: 'INR',
    locale: 'en-IN',
    symbol: '₹',
    label: 'INR (₹)',
  },
  USD: {
    code: 'USD',
    locale: 'en-US',
    symbol: '$',
    label: 'USD ($)',
  },
  EUR: {
    code: 'EUR',
    locale: 'fr-FR',
    symbol: '€',
    label: 'EUR (€)',
  },
  GBP: {
    code: 'GBP',
    locale: 'en-GB',
    symbol: '£',
    label: 'GBP (£)',
  },
};

export function getCurrencyConfig(currency: CurrencyCode = DEFAULT_CURRENCY): CurrencyConfig {
  return CURRENCY_CONFIGS[currency] ?? CURRENCY_CONFIGS[DEFAULT_CURRENCY];
}

/**
 * Centralized storefront currency formatter.
 * Defaults to INR using Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).
 */
export function formatPrice(amount: number, currency: CurrencyCode = DEFAULT_CURRENCY): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const config = getCurrencyConfig(currency);
  const hasDecimals = Math.abs(safeAmount % 1) > 0.001;

  return new Intl.NumberFormat(config.locale, {
    style: 'currency',
    currency: config.code,
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(safeAmount);
}
