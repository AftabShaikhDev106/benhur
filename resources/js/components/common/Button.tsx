import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'gold' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  children: ReactNode;
}

/**
 * Focus ring: a 1 px outline with offset in `--btn-ring` (default ink-950,
 * 17:1 on ivory pages). A button placed on a dark surface sets the ring in its
 * className: gold buttons on the dark hero/campaign sections use
 * `[--btn-ring:var(--color-gold-300)]` (10:1 on ink-950), outline buttons there
 * `[--btn-ring:var(--color-ivory-50)]`.
 */
const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-ink-950 text-ivory-50 border border-ink-950 hover:bg-ink-800 hover:border-ink-800',
  secondary:
    'bg-ivory-200 text-ink-950 border border-sand-200 hover:bg-sand-100 hover:border-sand-300',
  outline:
    'bg-transparent text-ink-950 border border-ink-950 hover:bg-ink-950 hover:text-ivory-50',
  ghost:
    'bg-transparent text-ink-900 border border-transparent hover:text-gold-600 hover:bg-ivory-200/60',
  gold:
    // Ivory on gold-600 = 5.8:1 (gold-500 was 3.8:1, below AA for 11 px labels);
    // hover deepens within the gold family (gold-700, 7.3:1).
    'bg-gold-600 text-ivory-50 border border-gold-600 hover:bg-gold-700 hover:border-gold-700',
  danger:
    'bg-benhur-burgundy text-ivory-50 border border-benhur-burgundy hover:opacity-90',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-4 py-2 text-[10px]',
  md: 'px-6 py-3 text-[11px]',
  lg: 'px-8 py-4 text-[11px]',
};

/** Shared by <Button> and <ButtonLink> so links styled as buttons look and focus the same. */
export function buttonClassName({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
}: { variant?: ButtonVariant; size?: ButtonSize; fullWidth?: boolean; className?: string }): string {
  return `inline-flex items-center justify-center gap-2 font-sans font-medium uppercase tracking-editorial transition-all duration-300 ease-luxury focus-visible:outline-solid focus-visible:outline-1 focus-visible:outline-offset-[3px] focus-visible:outline-[var(--btn-ring,var(--color-ink-950))] disabled:cursor-not-allowed disabled:opacity-45 aria-disabled:pointer-events-none aria-disabled:opacity-45 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${fullWidth ? 'w-full' : ''} ${className}`;
}

export function Button({ variant = 'primary', size = 'md', fullWidth = false, className = '', children, ...rest }: ButtonProps) {
  return (
    <button className={buttonClassName({ variant, size, fullWidth, className })} {...rest}>
      {children}
    </button>
  );
}
