import { forwardRef, type SelectHTMLAttributes } from 'react';

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, className = '', id, children, ...rest }, ref) => {
    const selectId = id ?? rest.name;
    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={selectId}
            className="mb-1.5 block font-sans text-[11px] font-medium uppercase tracking-editorial text-ink-700"
          >
            {label}
          </label>
        )}
        <select
          ref={ref}
          id={selectId}
          className={`w-full border bg-ivory-50 px-3.5 py-2.5 font-sans text-sm text-ink-950 focus:border-ink-950 focus:outline-none transition-colors ${
            error ? 'border-benhur-burgundy' : 'border-sand-200'
          } ${className}`}
          {...rest}
        >
          {children}
        </select>
        {error && (
          <p className="mt-1 font-sans text-xs text-benhur-burgundy">{error}</p>
        )}
      </div>
    );
  },
);

Select.displayName = 'Select';
