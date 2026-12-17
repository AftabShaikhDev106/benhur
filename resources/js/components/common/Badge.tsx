import type { ReactNode } from 'react';

type BadgeVariant = 'neutral' | 'gold' | 'dark' | 'emerald' | 'burgundy';

interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
}

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-ivory-200 text-ink-700 border border-sand-200',
  gold: 'bg-gold-300/20 text-gold-600 border border-gold-400/40',
  dark: 'bg-ink-950 text-ivory-50 border border-ink-950',
  emerald: 'bg-maison-emerald/10 text-maison-emerald border border-maison-emerald/25',
  burgundy: 'bg-maison-burgundy/10 text-maison-burgundy border border-maison-burgundy/25',
};

export function Badge({ variant = 'neutral', children, className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 font-sans text-[10px] font-medium uppercase tracking-editorial ${BADGE_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
