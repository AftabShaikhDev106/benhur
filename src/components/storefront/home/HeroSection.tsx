import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/common/Button';
import type { HomepageSectionProps } from './types';

export function HeroSection({ config }: HomepageSectionProps) {
  const { hero } = config;
  const mobileSrc = hero.mobileImage || hero.desktopImage;

  return (
    <section className="relative flex min-h-[78vh] items-center overflow-hidden bg-ink-950 text-ivory-50">
      <picture className="absolute inset-0 h-full w-full">
        <source media="(max-width: 767px)" srcSet={mobileSrc} />
        <img
          src={hero.desktopImage}
          alt={hero.heading}
          className="h-full w-full object-cover object-center opacity-80"
        />
      </picture>
      <div className="absolute inset-0 bg-gradient-to-r from-ink-950/75 via-ink-950/35 to-transparent" />

      <div className="editorial-container relative z-10 py-24 lg:py-32">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
          className="max-w-xl"
        >
          <p className="font-sans text-[11px] font-medium uppercase tracking-widest-luxury text-gold-300">
            {hero.eyebrow}
          </p>
          <h1 className="mt-4 font-serif text-4xl font-normal leading-[1.06] text-ivory-50 sm:text-5xl lg:text-6xl">
            {hero.heading}
          </h1>
          <p className="mt-5 font-sans text-sm leading-relaxed text-ivory-200/90 sm:text-base">
            {hero.description}
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-4">
            <Link to={hero.ctaHref}>
              <Button variant="gold" size="lg">
                {hero.ctaLabel}
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
            {hero.secondaryCtaLabel && (
              <Link to={hero.secondaryCtaHref}>
                <Button
                  variant="outline"
                  size="lg"
                  className="border-ivory-200/70 text-ivory-50 hover:bg-ivory-50 hover:text-ink-950"
                >
                  {hero.secondaryCtaLabel}
                </Button>
              </Link>
            )}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
