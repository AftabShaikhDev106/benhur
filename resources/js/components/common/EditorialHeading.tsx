interface EditorialHeadingProps {
  eyebrow?: string;
  title: string;
  description?: string;
  align?: 'left' | 'center';
  className?: string;
  /** Heading level; h2 by default (sections), h1 for a page's own title. */
  as?: 'h1' | 'h2';
}

export function EditorialHeading({
  eyebrow,
  title,
  description,
  align = 'center',
  className = '',
  as: Heading = 'h2',
}: EditorialHeadingProps) {
  const alignment = align === 'center' ? 'text-center mx-auto' : 'text-left';

  return (
    <div className={`max-w-2xl ${alignment} ${className}`}>
      {eyebrow && <p className="editorial-eyebrow mb-3">{eyebrow}</p>}
      <Heading className="editorial-title">{title}</Heading>
      {description && (
        <p className="mt-4 font-sans text-sm leading-relaxed text-ink-500 sm:text-[15px]">
          {description}
        </p>
      )}
    </div>
  );
}
