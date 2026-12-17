import { EditorialHeading } from '@/components/common/EditorialHeading';
import type { HomepageSectionProps } from './types';

const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI'];

export function BrandPhilosophySection({ config }: HomepageSectionProps) {
  const { brandPhilosophy } = config;

  return (
    <section className="border-b border-sand-200 bg-ivory-100 py-20 lg:py-28">
      <div className="editorial-container">
        <EditorialHeading eyebrow={brandPhilosophy.eyebrow} title={brandPhilosophy.heading} />

        <div className="mt-14 grid grid-cols-1 divide-y divide-sand-200 border border-sand-200 bg-ivory-50 md:grid-cols-3 md:divide-x md:divide-y-0">
          {brandPhilosophy.pillars.map((pillar, index) => (
            <div key={pillar.title} className="p-8 sm:p-10">
              <span className="font-serif text-3xl italic text-gold-500">
                {NUMERALS[index] ?? String(index + 1)}
              </span>
              <h3 className="mt-4 font-serif text-2xl text-ink-950">{pillar.title}</h3>
              <p className="mt-3 font-sans text-xs leading-relaxed text-ink-500 sm:text-sm">
                {pillar.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
