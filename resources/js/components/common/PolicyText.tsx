/**
 * Renders a policy page body written as plain text: blank lines separate
 * paragraphs, a line starting with "## " is a heading, lines starting with
 * "- " form a list. Never interpreted as HTML (React escapes everything).
 */
export function PolicyText({ body }: { body: string }) {
  const blocks = body.replace(/\r\n/g, '\n').split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);

  return (
    <div className="space-y-5 font-sans text-sm leading-relaxed text-ink-700">
      {blocks.map((block, i) => {
        if (block.startsWith('## ')) {
          return (
            <h2 key={i} className="pt-4 font-serif text-2xl text-ink-950">
              {block.slice(3).trim()}
            </h2>
          );
        }
        const lines = block.split('\n');
        if (lines.every((l) => l.trim().startsWith('- '))) {
          return (
            <ul key={i} className="list-disc space-y-1.5 pl-5">
              {lines.map((l, j) => (
                <li key={j}>{l.trim().slice(2)}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={i} className="whitespace-pre-line">
            {block}
          </p>
        );
      })}
    </div>
  );
}
