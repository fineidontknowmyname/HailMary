interface KineticHeadingProps {
  before: string;
  accent: string;
  className?: string;
}

function words(text: string) {
  return text.trim().split(/\s+/).map((word, index) => <span key={`${index}-${word}`} className="kinetic-word" aria-hidden="true">
    {Array.from(word).map((character, offset) => <span className="kinetic-character" key={offset}>{character}</span>)}
    {index < text.trim().split(/\s+/).length - 1 && <span className="kinetic-space"> </span>}
  </span>);
}

export function KineticHeading({ before, accent, className }: KineticHeadingProps) {
  return (
    <h1 className={`kinetic-heading${className ? ` ${className}` : ''}`} aria-label={`${before} ${accent}`}>
      <span className="kinetic-line" aria-hidden="true">{words(before)}</span>
      <br aria-hidden="true" />
      <em className="kinetic-accent" aria-hidden="true">{words(accent)}</em>
    </h1>
  );
}
