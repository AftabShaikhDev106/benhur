import { forwardRef, type InputHTMLAttributes } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, className = '', id, ...rest }, ref) => {
    const inputId = id ?? rest.name;
    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="mb-1.5 block font-sans text-[11px] font-medium uppercase tracking-editorial text-ink-700"
          >
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          className={`w-full border bg-ivory-50 px-3.5 py-2.5 font-sans text-sm text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none transition-colors ${
            error ? 'border-maison-burgundy' : 'border-sand-200'
          } ${className}`}
          {...rest}
        />
        {error && (
          <p className="mt-1 font-sans text-xs text-maison-burgundy">{error}</p>
        )}
        {!error && helperText && (
          <p className="mt-1 font-sans text-xs text-ink-500">{helperText}</p>
        )}
      </div>
    );
  },
);

Input.displayName = 'Input';
