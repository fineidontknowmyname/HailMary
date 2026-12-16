import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Github } from 'lucide-react';
import { PublishedEvidence } from './PublishedEvidence';
import { getContactLinks, getInitials, safeExternalHref, vp } from './portfolioUtils';
import type { PortfolioTemplateProps } from './types';

const FONT = "'Inter', 'Helvetica Neue', Arial, sans-serif";

export default function MinimalTemplate({
  profile,
  projects,
  evidence = [],
  viewport = 'auto',
  previewMode = false,
}: PortfolioTemplateProps) {
  const displayName = (profile.name || '').trim() || (profile.username ? `@${profile.username}` : 'Your Name');
  const initials = getInitials(profile.name, profile.username);
  const contactLinks = useMemo(() => getContactLinks(profile), [profile]);
  const photoSrc = profile.photo?.src || null;

  const containerPad = vp(
    viewport,
    'mx-auto max-w-2xl px-5 py-10 sm:px-8 sm:py-16',
    'mx-auto max-w-2xl px-8 py-16',
    'mx-auto max-w-2xl px-5 py-8',
  );

  const headerFlex = vp(
    viewport,
    'flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5',
    'flex flex-row items-center gap-5',
    'flex flex-col gap-3',
  );

  return (
    <div
      style={{
        background: '#FFFFFF',
        color: '#111111',
        fontFamily: FONT,
        minHeight: previewMode ? '100%' : '100vh',
      }}
    >
      <div className={containerPad}>
        <header className="min-w-0">
          <div className={headerFlex}>
            <div
              className="h-14 w-14 shrink-0 overflow-hidden rounded-full border border-neutral-300 bg-neutral-100 flex items-center justify-center"
              aria-hidden={!photoSrc}
            >
              {photoSrc ? (
                <img src={photoSrc} alt={displayName} className="h-full w-full object-cover" />
              ) : (
                <span className="text-sm font-semibold tracking-wide text-neutral-800 select-none">
                  {initials}
                </span>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 break-words">
                {displayName}
              </h1>
              {profile.headline && (
                <p className="mt-1 text-base font-medium text-neutral-700 break-words">
                  {profile.headline}
                </p>
              )}
              {(profile.location || profile.username) && (
                <p className="mt-1 text-xs text-neutral-600 break-words">
                  {[profile.username ? `@${profile.username}` : null, profile.location]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
            </div>
          </div>

          {profile.bio && (
            <p className="mt-5 max-w-prose text-[15px] leading-relaxed text-neutral-700 break-words">
              {profile.bio}
            </p>
          )}

          {contactLinks.length > 0 && (
            <nav aria-label="Contact links" className="mt-5">
              <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                {contactLinks.map((item) => (
                  <li key={item.key}>
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={previewMode ? (e) => e.preventDefault() : undefined}
                      className="inline-flex items-center py-1 text-neutral-700 underline decoration-neutral-400 underline-offset-4 hover:text-neutral-950 hover:decoration-neutral-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 break-all"
                    >
                      {item.kind === 'platform' ? `${item.label} (${item.display})` : item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          )}
        </header>

        <main className="mt-12 min-w-0">
          <section aria-label="Work">
            <div className="flex items-baseline justify-between gap-4 border-b border-neutral-200 pb-3">
              <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-neutral-600">
                Work
              </h2>
              {projects.length > 0 && (
                <span className="text-xs text-neutral-600">
                  {projects.length} {projects.length === 1 ? 'project' : 'projects'}
                </span>
              )}
            </div>

            {projects.length === 0 ? (
              <p className="mt-6 text-sm text-neutral-600">No public projects selected yet.</p>
            ) : (
              <ul className="divide-y divide-neutral-200">
                {projects.map((p) => {
                  const demoHref = safeExternalHref(p.live_url);
                  const codeHref = safeExternalHref(p.github_url);
                  const isFeatured = Boolean(p.featured);

                  return (
                    <li
                      key={p.id}
                      className={`py-6 ${isFeatured ? 'border-l-2 border-neutral-900 pl-4' : ''}`}
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div className="flex flex-wrap items-baseline gap-2.5 min-w-0">
                          <h3 className="text-base font-semibold text-neutral-950 break-words">
                            {p.title}
                          </h3>
                          {isFeatured && (
                            <span className="border border-neutral-900 bg-neutral-900 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                              Featured
                            </span>
                          )}
                        </div>
                        <span className="shrink-0 text-xs uppercase tracking-wide text-neutral-600">
                          {p.status}
                        </span>
                      </div>

                      {(demoHref || codeHref) && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs font-semibold">
                          {demoHref && (
                            <a
                              href={demoHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={previewMode ? (e) => e.preventDefault() : undefined}
                              aria-label={`Demo for ${p.title}`}
                              className="inline-flex items-center gap-1.5 rounded border border-neutral-900 bg-neutral-900 px-2.5 py-1 text-white hover:bg-neutral-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950"
                            >
                              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                              Demo
                            </a>
                          )}
                          {codeHref && (
                            <a
                              href={codeHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={previewMode ? (e) => e.preventDefault() : undefined}
                              aria-label={`Code for ${p.title}`}
                              className="inline-flex items-center gap-1.5 rounded border border-neutral-300 bg-white px-2.5 py-1 text-neutral-900 hover:border-neutral-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950"
                            >
                              <Github className="h-3 w-3 shrink-0" aria-hidden="true" />
                              Code
                            </a>
                          )}
                        </div>
                      )}

                      {p.public_summary && (
                        <p className="mt-3 text-sm leading-relaxed text-neutral-700 break-words">
                          {p.public_summary}
                        </p>
                      )}

                      {p.metrics && (
                        <p className="mt-2.5 border-l-2 border-neutral-300 pl-3 text-xs font-medium text-neutral-800 break-words">
                          Outcome: {p.metrics}
                        </p>
                      )}

                      {p.tech_stack.length > 0 && (
                        <p className="mt-2.5 text-xs text-neutral-600 break-words">
                          {p.tech_stack.join(' · ')}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <PublishedEvidence evidence={evidence} variant="minimal" viewport={viewport} />
        </main>

        <footer className="mt-16 border-t border-neutral-200 pt-6 flex flex-wrap items-center justify-between gap-4 text-xs text-neutral-600">
          <span>{displayName}</span>
          {previewMode ? (
            <span>Built with HailMary</span>
          ) : (
            <Link
              to="/"
              className="hover:text-neutral-950 underline decoration-neutral-300 underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950"
            >
              Built with HailMary
            </Link>
          )}
        </footer>
      </div>
    </div>
  );
}
