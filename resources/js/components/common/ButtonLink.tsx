import type { ReactNode } from 'react';
import { buttonClassName, type ButtonSize, type ButtonVariant } from '@/components/common/Button';
import { Link, type LinkProps } from '@/lib/navigation';

interface ButtonLinkProps extends Omit<LinkProps, 'className' | 'children'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * A navigation link that looks like a Button. Replaces `<Link><Button/></Link>`,
 * which nested two interactive elements (two Tab stops, invalid HTML).
 */
export function ButtonLink({ variant, size, fullWidth, className, children, ...rest }: ButtonLinkProps) {
  return (
    <Link className={buttonClassName({ variant, size, fullWidth, className })} {...rest}>
      {children}
    </Link>
  );
}
