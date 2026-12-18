import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'gold' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  children: ReactNode;
}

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
    // gold-600 (5.8:1 with ivory text) — gold-500 was 3.8:1, below WCAG AA for 11 px labels.
    'bg-gold-600 text-ivory-50 border border-gold-600 hover:bg-ink-950 hover:border-ink-950',
  danger:
    'bg-maison-burgundy text-ivory-50 border border-maison-burgundy hover:opacity-90',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-4 py-2 text-[10px]',
  md: 'px-6 py-3 text-[11px]',
  lg: 'px-8 py-4 text-[11px]',
};

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 font-sans font-medium uppercase tracking-editorial transition-all duration-300 ease-luxury disabled:cursor-not-allowed disabled:opacity-45 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
