import { ArrowRight } from 'lucide-react';
import { Link } from '@/lib/navigation';
import { EditorialHeading } from '@/components/common/EditorialHeading';
import type { HomepageSectionProps } from './types';

export function BrandIntroSection({ config }: HomepageSectionProps) {
  const { brandIntro } = config;

  return (
    <section className="border-b border-sand-200 bg-ivory-100 py-20 lg:py-28">
      <div className="editorial-container">
        <EditorialHeading
          eyebrow={brandIntro.eyebrow}
          title={brandIntro.heading}
          description={brandIntro.body}
        />
        <div className="mt-8 flex justify-center">
          <Link to="/collections" className="editorial-link">
            Discover Our Heritage
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
