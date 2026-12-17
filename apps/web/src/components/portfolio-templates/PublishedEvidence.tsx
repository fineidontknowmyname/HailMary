import type { ShowcaseClaim } from '@hailmary/types/src/evidenceShowcase';
import type { PortfolioViewport } from './types';
import { vp } from './portfolioUtils';

export interface PublishedEvidenceProps {
  evidence?: ShowcaseClaim[];
  variant?: 'editorial' | 'minimal' | 'terminal';
  dark?: boolean;
  viewport?: PortfolioViewport;
}

export function PublishedEvidence({
  evidence = [],
  variant = 'minimal',
  dark = false,
  viewport = 'auto',
}: PublishedEvidenceProps) {
  if (!evidence.length) return null;

  if (variant === 'terminal') {
    return (
      <section className="mt-10 min-w-0 break-words" aria-label="Reviewed evidence">
        <div className="mb-3 text-xs uppercase tracking-[0.16em]" style={{ color: '#8DA396' }}>
          # reviewed_evidence ({evidence.length})
        </div>
        <p className="mb-4 text-xs leading-relaxed" style={{ color: '#A5B8AC' }}>
          Selected, current learning and project evidence; not a degree, certification, or employment guarantee.
        </p>
        <ul className="space-y-3">
          {evidence.map((claim, index) => (
            <li
              key={`${claim.title}-${index}`}
              className="border-l-2 pl-4 py-1"
              style={{ borderColor: '#4A5D52' }}
            >
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h3 className="font-bold text-sm" style={{ color: '#F2F7F3' }}>
                  {claim.title}
                </h3>
                <span className="text-xs" style={{ color: '#E3B15B' }}>
                  [{claim.version}]
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: '#C8D3CC' }}>
                {claim.detail}
              </p>
              <p className="mt-1 text-[11px]" style={{ color: '#8DA396' }}>
                {claim.kind === 'competency'
                  ? 'Human rubric and delayed independent transfer'
                  : 'Human project review'}
              </p>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  if (variant === 'editorial') {
    const borderColor = dark ? '#2E2A54' : '#E2E4EF';
    const cardBg = dark ? '#1B1832' : '#FFFFFF';
    const headingColor = dark ? '#F1EFFF' : '#1E1B4B';
    const bodyColor = dark ? '#C4BFE8' : '#43476B';
    const mutedColor = dark ? '#A8A3D6' : '#565B7A';
    const labelColor = dark ? '#D4F547' : '#3A2BC4';

    return (
      <section className="min-w-0 break-words" aria-label="Reviewed evidence">
        <h2
          className="text-xs font-bold uppercase tracking-[0.2em] mb-2"
          style={{ color: labelColor, fontFamily: 'Sora, Manrope, sans-serif' }}
        >
          Reviewed Evidence
        </h2>
        <p className="text-xs mb-5 max-w-2xl" style={{ color: mutedColor }}>
          Selected, current learning and project evidence; not a degree, certification, or employment guarantee.
        </p>
        <div className={`grid gap-4 ${vp(viewport, 'grid-cols-1 sm:grid-cols-2', 'grid-cols-2', 'grid-cols-1')}`}>
          {evidence.map((claim, index) => (
            <article
              key={`${claim.title}-${index}`}
              className="border p-5 min-w-0"
              style={{ borderColor, background: cardBg }}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-sm font-bold" style={{ color: headingColor, fontFamily: 'Sora, Manrope, sans-serif' }}>
                  {claim.title}
                </h3>
                <span className="text-[11px] font-semibold" style={{ color: labelColor }}>
                  {claim.version}
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed" style={{ color: bodyColor }}>
                {claim.detail}
              </p>
              <p className="mt-2 text-xs" style={{ color: mutedColor }}>
                {claim.kind === 'competency'
                  ? 'Human rubric and delayed independent transfer'
                  : 'Human project review'}
              </p>
            </article>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="mt-14 min-w-0 break-words" aria-label="Reviewed evidence">
      <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-neutral-600">
        Reviewed evidence
      </h2>
      <p className="mt-2 text-xs text-neutral-600 leading-relaxed">
        Selected, current learning and project evidence; not a degree, certification, or employment guarantee.
      </p>
      <ul className="mt-5 divide-y divide-neutral-200 border-t border-neutral-200">
        {evidence.map((claim, index) => (
          <li className="py-4" key={`${claim.title}-${index}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-neutral-900">{claim.title}</h3>
              <span className="text-xs text-neutral-600">{claim.version}</span>
            </div>
            <p className="mt-1 text-sm text-neutral-700 leading-relaxed">{claim.detail}</p>
            <p className="mt-1 text-xs text-neutral-600">
              {claim.kind === 'competency'
                ? 'Human rubric and delayed independent transfer'
                : 'Human project review'}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
