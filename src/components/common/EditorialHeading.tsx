interface EditorialHeadingProps {
  eyebrow?: string;
  title: string;
  description?: string;
  align?: 'left' | 'center';
  className?: string;
}

export function EditorialHeading({
  eyebrow,
  title,
  description,
  align = 'center',
  className = '',
}: EditorialHeadingProps) {
  const alignment = align === 'center' ? 'text-center mx-auto' : 'text-left';

  return (
    <div className={`max-w-2xl ${alignment} ${className}`}>
      {eyebrow && <p className="editorial-eyebrow mb-3">{eyebrow}</p>}
      <h2 className="editorial-title">{title}</h2>
      {description && (
        <p className="mt-4 font-sans text-sm leading-relaxed text-ink-500 sm:text-[15px]">
          {description}
        </p>
      )}
    </div>
  );
}
