import { Button } from '@/components/common/Button';
import { Drawer } from '@/components/common/Drawer';
import type { FragranceConcentration, FragranceFamily } from '@/types';
import {
  FRAGRANCE_CONCENTRATIONS,
  FRAGRANCE_FAMILIES,
  PRICE_RANGE_OPTIONS,
  type AvailabilityFilter,
  type CatalogueFilterState,
  type PriceRangeKey,
} from '@/utils/catalogue';

interface CatalogueFilterDrawerProps {
  open: boolean;
  onClose: () => void;
  filters: CatalogueFilterState;
  onChange: (next: CatalogueFilterState) => void;
  onClearAll: () => void;
  resultCount: number;
}

export function CatalogueFilterDrawer({
  open,
  onClose,
  filters,
  onChange,
  onClearAll,
  resultCount,
}: CatalogueFilterDrawerProps) {
  const toggleFamily = (family: FragranceFamily) => {
    const exists = filters.families.includes(family);
    onChange({
      ...filters,
      families: exists
        ? filters.families.filter((f) => f !== family)
        : [...filters.families, family],
    });
  };

  const toggleConcentration = (concentration: FragranceConcentration) => {
    const exists = filters.concentrations.includes(concentration);
    onChange({
      ...filters,
      concentrations: exists
        ? filters.concentrations.filter((c) => c !== concentration)
        : [...filters.concentrations, concentration],
    });
  };

  return (
    <Drawer open={open} onClose={onClose} title="Refine Selection" side="left">
      <div className="flex min-h-full flex-col justify-between p-6">
        <div className="space-y-8">
          {/* Fragrance Family */}
          <div>
            <h3 className="mb-3 font-sans text-[10px] font-medium uppercase tracking-editorial text-gold-600">
              Olfactory Family
            </h3>
            <div className="space-y-2.5">
              {FRAGRANCE_FAMILIES.map((family) => {
                const checked = filters.families.includes(family);
                return (
                  <label
                    key={family}
                    className="flex cursor-pointer items-center gap-3 font-sans text-xs text-ink-800 hover:text-ink-950"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleFamily(family)}
                      className="h-4 w-4 accent-ink-950"
                    />
                    <span>{family}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Concentration */}
          <div className="border-t border-sand-200 pt-6">
            <h3 className="mb-3 font-sans text-[10px] font-medium uppercase tracking-editorial text-gold-600">
              Concentration
            </h3>
            <div className="space-y-2.5">
              {FRAGRANCE_CONCENTRATIONS.map((concentration) => {
                const checked = filters.concentrations.includes(concentration);
                return (
                  <label
                    key={concentration}
                    className="flex cursor-pointer items-center gap-3 font-sans text-xs text-ink-800 hover:text-ink-950"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleConcentration(concentration)}
                      className="h-4 w-4 accent-ink-950"
                    />
                    <span>{concentration}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Price Range */}
          <div className="border-t border-sand-200 pt-6">
            <h3 className="mb-3 font-sans text-[10px] font-medium uppercase tracking-editorial text-gold-600">
              Price Range
            </h3>
            <div className="space-y-2.5">
              {PRICE_RANGE_OPTIONS.map((option) => (
                <label
                  key={option.key}
                  className="flex cursor-pointer items-center gap-3 font-sans text-xs text-ink-800 hover:text-ink-950"
                >
                  <input
                    type="radio"
                    name="drawer-price-range"
                    checked={filters.priceRange === option.key}
                    onChange={() =>
                      onChange({ ...filters, priceRange: option.key as PriceRangeKey })
                    }
                    className="h-4 w-4 accent-ink-950"
                  />
                  <span>{option.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Availability */}
          <div className="border-t border-sand-200 pt-6">
            <h3 className="mb-3 font-sans text-[10px] font-medium uppercase tracking-editorial text-gold-600">
              Atelier Availability
            </h3>
            <div className="space-y-2.5">
              {(
                [
                  { value: 'all', label: 'All Creations' },
                  { value: 'in-stock', label: 'In Stock Only' },
                  { value: 'low-stock', label: 'Limited Last Flacons' },
                ] as { value: AvailabilityFilter; label: string }[]
              ).map((item) => (
                <label
                  key={item.value}
                  className="flex cursor-pointer items-center gap-3 font-sans text-xs text-ink-800 hover:text-ink-950"
                >
                  <input
                    type="radio"
                    name="drawer-availability"
                    checked={filters.availability === item.value}
                    onChange={() => onChange({ ...filters, availability: item.value })}
                    className="h-4 w-4 accent-ink-950"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-3 border-t border-sand-200 pt-5">
          <Button type="button" variant="outline" onClick={onClearAll}>
            Clear All
          </Button>
          <Button type="button" variant="primary" onClick={onClose}>
            View {resultCount} {resultCount === 1 ? 'Scent' : 'Scents'}
          </Button>
        </div>
      </div>
    </Drawer>
  );
}
