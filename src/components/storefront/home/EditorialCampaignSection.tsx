import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/common/Button';
import type { HomepageSectionProps } from './types';

export function EditorialCampaignSection({ config }: HomepageSectionProps) {
  const { editorialCampaign } = config;

  return (
    <section className="bg-ink-950 text-ivory-100">
      <div className="editorial-container py-16 lg:py-24">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-16">
          <div className="aspect-[16/10] overflow-hidden border border-ink-800 bg-ink-900 lg:col-span-7">
            <img
              src={editorialCampaign.image}
              alt={editorialCampaign.heading}
              className="h-full w-full object-cover object-center"
              loading="lazy"
            />
          </div>

          <div className="lg:col-span-5">
            <p className="font-sans text-[11px] font-medium uppercase tracking-widest-luxury text-gold-300">
              {editorialCampaign.eyebrow}
            </p>
            <h2 className="mt-4 font-serif text-3xl font-normal leading-[1.1] text-ivory-50 sm:text-4xl lg:text-5xl">
              {editorialCampaign.heading}
            </h2>
            <p className="mt-5 font-sans text-sm leading-relaxed text-sand-200">
              {editorialCampaign.description}
            </p>
            <div className="mt-8">
              <Link to={editorialCampaign.ctaHref}>
                <Button variant="gold" size="lg">
                  {editorialCampaign.ctaLabel}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
