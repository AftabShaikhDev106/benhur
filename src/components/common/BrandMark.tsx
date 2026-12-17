interface BrandMarkProps {
  inverted?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function BrandMark({ inverted = false, size = 'md' }: BrandMarkProps) {
  const titleSize =
    size === 'lg'
      ? 'text-2xl sm:text-3xl tracking-[0.24em] sm:tracking-[0.28em]'
      : size === 'sm'
        ? 'text-sm sm:text-base tracking-[0.2em] sm:tracking-[0.24em]'
        : 'text-[15px] sm:text-xl md:text-2xl tracking-[0.16em] sm:tracking-[0.26em]';

  return (
    <div className="inline-flex flex-col items-center select-none">
      <span
        className={`font-serif font-medium uppercase leading-none whitespace-nowrap ${titleSize} ${
          inverted ? 'text-ivory-50' : 'text-ink-950'
        }`}
      >
        MAISON BENHUR
      </span>
      <span
        className={`mt-1 font-sans text-[8px] sm:text-[9px] uppercase tracking-[0.26em] sm:tracking-[0.32em] ${
          inverted ? 'text-gold-300' : 'text-gold-600'
        }`}
      >
        Paris · Grasse
      </span>
    </div>
  );
}
