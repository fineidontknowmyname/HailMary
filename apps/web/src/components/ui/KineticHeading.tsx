interface KineticHeadingProps {
  before: string;
  accent: string;
  className?: string;
}

function characters(text: string) {
  return Array.from(text).map((character, index) => (
    <span key={`${index}-${character}`} aria-hidden="true">
      {character === ' ' ? '\u00a0' : character}
    </span>
  ));
}

export function KineticHeading({ before, accent, className }: KineticHeadingProps) {
  return (
    <h1 className={`kinetic-heading${className ? ` ${className}` : ''}`} aria-label={`${before} ${accent}`}>
      <span className="kinetic-line" aria-hidden="true">{characters(before)}</span>
      <br aria-hidden="true" />
      <em className="kinetic-accent" aria-hidden="true">{characters(accent)}</em>
    </h1>
  );
}
