import { Fragment, type CSSProperties } from 'react';

interface KineticHeadingProps {
  before: string;
  accent: string;
  className?: string;
}

function words(parts: string[], delayOffset = 0) {
  return parts.map((word, index) => <Fragment key={`${index}-${word}`}>
    {index > 0 && ' '}
    <span className="kinetic-word" style={{ '--word-delay': `${(delayOffset + index) * 40}ms` } as CSSProperties}>{word}</span>
  </Fragment>);
}

export function KineticHeading({ before, accent, className }: KineticHeadingProps) {
  const firstLine = before.trim().split(/\s+/);
  return (
    <h1 className={`kinetic-heading${className ? ` ${className}` : ''}`} aria-label={`${before} ${accent}`}>
      <span className="kinetic-line" aria-hidden="true">{words(firstLine)}</span>
      <br aria-hidden="true" />
      <em className="kinetic-accent" aria-hidden="true">{words(accent.trim().split(/\s+/), firstLine.length)}</em>
    </h1>
  );
}
