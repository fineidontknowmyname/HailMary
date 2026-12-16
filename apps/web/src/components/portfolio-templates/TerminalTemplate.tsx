import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Github } from 'lucide-react';
import { PublishedEvidence } from './PublishedEvidence';
import { getContactLinks, getInitials, safeExternalHref, vp } from './portfolioUtils';
import type { PortfolioTemplateProps } from './types';

const BG = '#0B0E0C';
const SURFACE = '#111613';
const BORDER = '#2A3830';
const FG = '#D2DDD6';
const BRIGHT = '#F4F8F5';
const DIM = '#8DA396';
const ACCENT = '#5BE38B';
const AMBER = '#EDBE6B';
const FONT = "'JetBrains Mono', 'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace";

export default function TerminalTemplate({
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
  const handleSlug = profile.username || 'draft';

  const containerPad = vp(
    viewport,
    'mx-auto max-w-3xl px-4 py-8 text-[13px] leading-relaxed sm:px-8 sm:py-12 sm:text-sm',
    'mx-auto max-w-3xl px-8 py-12 text-sm leading-relaxed',
    'mx-auto max-w-3xl px-4 py-7 text-[13px] leading-relaxed',
  );

  const headerLayout = vp(
    viewport,
    'mt-4 flex flex-col sm:flex-row sm:items-start gap-4',
    'mt-4 flex flex-row items-start gap-5',
    'mt-4 flex flex-col items-start gap-3',
  );

  return (
    <div style={{ background: BG, color: FG, fontFamily: FONT, minHeight: previewMode ? '100%' : '100vh' }}>
      <div className={containerPad}>
        {/* Command prompt header */}
        <header className="min-w-0">
          <div className="break-all text-xs">
            <span style={{ color: ACCENT }}>visitor@portfolio</span>
            <span style={{ color: DIM }}>:</span>
            <span style={{ color: AMBER }}>~/{handleSlug}</span>
            <span style={{ color: DIM }}>$ whoami</span>
          </div>

          <div className={headerLayout}>
            <div
              className="h-16 w-16 shrink-0 overflow-hidden border flex items-center justify-center"
              style={{ borderColor: ACCENT, background: SURFACE }}
              aria-hidden={!photoSrc}
            >
              {photoSrc ? (
                <img src={photoSrc} alt={displayName} className="h-full w-full object-cover" />
              ) : (
                <span className="text-base font-bold select-none" style={{ color: ACCENT }}>
                  [{initials}]
                </span>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <h1 className="text-2xl sm:text-3xl font-bold break-words" style={{ color: BRIGHT }}>
                {displayName}
              </h1>
              {profile.headline && (
                <p className="mt-1 text-sm sm:text-base font-semibold break-words" style={{ color: ACCENT }}>
                  &gt; {profile.headline}
                </p>
              )}
              {profile.location && (
                <p className="mt-1 text-xs break-words" style={{ color: DIM }}>
                  # location: {profile.location}
                </p>
              )}
            </div>
          </div>

          {profile.bio && (
            <p
              className="mt-4 max-w-2xl whitespace-pre-wrap break-words border-l-2 pl-3.5 text-sm leading-relaxed"
              style={{ borderColor: BORDER, color: FG }}
            >
              {profile.bio}
            </p>
          )}
        </header>

        {/* Contact links — hidden when empty */}
        {contactLinks.length > 0 && (
          <section className="mt-8 min-w-0" aria-label="Contact links">
            <div className="text-xs break-all">
              <span style={{ color: ACCENT }}>visitor@portfolio</span>
              <span style={{ color: DIM }}>:</span>
              <span style={{ color: AMBER }}>~/{handleSlug}</span>
              <span style={{ color: DIM }}>$ cat links.txt</span>
            </div>
            <ul className="mt-3 space-y-2 border p-3.5" style={{ borderColor: BORDER, background: SURFACE }}>
              {contactLinks.map((item) => (
                <li key={item.key} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-xs sm:text-sm min-w-0">
                  <span className="w-24 shrink-0 uppercase tracking-wider text-[11px]" style={{ color: DIM }}>
                    {item.label}
                  </span>
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={previewMode ? (e) => e.preventDefault() : undefined}
                    className="min-w-0 break-all underline decoration-[#2A3830] underline-offset-4 hover:decoration-[#5BE38B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                    style={{ color: ACCENT, outlineColor: ACCENT }}
                  >
                    {item.kind === 'platform' ? item.display : item.href}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Projects — server order preserved */}
        <main className="mt-8 min-w-0">
          <section aria-label="Projects">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
              <div className="break-all">
                <span style={{ color: ACCENT }}>visitor@portfolio</span>
                <span style={{ color: DIM }}>:</span>
                <span style={{ color: AMBER }}>~/{handleSlug}</span>
                <span style={{ color: DIM }}>$ ls -la projects/</span>
              </div>
              {projects.length > 0 && (
                <span style={{ color: DIM }}>total {projects.length}</span>
              )}
            </div>

            {projects.length === 0 ? (
              <p className="mt-3 text-xs border border-dashed p-4" style={{ color: DIM, borderColor: BORDER }}>
                # no public projects selected yet
              </p>
            ) : (
              <div className="mt-4 space-y-5">
                {projects.map((p) => {
                  const demoHref = safeExternalHref(p.live_url);
                  const codeHref = safeExternalHref(p.github_url);
                  const isFeatured = Boolean(p.featured);

                  return (
                    <article
                      key={p.id}
                      className="border p-4 min-w-0"
                      style={{
                        borderColor: isFeatured ? ACCENT : BORDER,
                        borderLeftWidth: isFeatured ? 4 : 1,
                        background: SURFACE,
                      }}
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div className="flex flex-wrap items-baseline gap-2 min-w-0">
                          <h3 className="text-base font-bold break-words" style={{ color: BRIGHT }}>
                            {p.title}
                          </h3>
                          {isFeatured && (
                            <span
                              className="px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                              style={{ background: ACCENT, color: BG }}
                            >
                              featured
                            </span>
                          )}
                        </div>
                        <span className="text-xs shrink-0" style={{ color: AMBER }}>
                          [{p.status.toLowerCase()}]
                        </span>
                      </div>

                      {(demoHref || codeHref) && (
                        <div className="mt-2.5 flex flex-wrap gap-2.5 text-xs">
                          {demoHref && (
                            <a
                              href={demoHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={previewMode ? (e) => e.preventDefault() : undefined}
                              aria-label={`Demo for ${p.title}`}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                              style={{ background: ACCENT, color: BG, outlineColor: ACCENT }}
                            >
                              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                              [Demo]
                            </a>
                          )}
                          {codeHref && (
                            <a
                              href={codeHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={previewMode ? (e) => e.preventDefault() : undefined}
                              aria-label={`Code for ${p.title}`}
                              className="inline-flex items-center gap-1.5 border px-2.5 py-1 font-bold hover:opacity-85 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                              style={{ borderColor: ACCENT, color: ACCENT, outlineColor: ACCENT }}
                            >
                              <Github className="h-3 w-3 shrink-0" aria-hidden="true" />
                              [Code]
                            </a>
                          )}
                        </div>
                      )}

                      {p.public_summary && (
                        <p className="mt-3 text-xs sm:text-sm leading-relaxed break-words" style={{ color: FG }}>
                          {p.public_summary}
                        </p>
                      )}

                      {p.metrics && (
                        <p className="mt-2.5 text-xs font-semibold break-words" style={{ color: AMBER }}>
                          &gt; outcome: {p.metrics}
                        </p>
                      )}

                      {p.tech_stack.length > 0 && (
                        <p className="mt-2 text-xs break-words" style={{ color: DIM }}>
                          # stack: {p.tech_stack.join(' · ')}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <PublishedEvidence evidence={evidence} variant="terminal" viewport={viewport} />
        </main>

        {/* Secondary attribution footer */}
        <footer
          className="mt-12 border-t pt-5 flex flex-wrap items-center justify-between gap-4 text-xs"
          style={{ borderColor: BORDER, color: DIM }}
        >
          <div className="break-all">
            <span style={{ color: ACCENT }}>visitor@portfolio</span>
            <span>:</span>
            <span style={{ color: AMBER }}>~/{handleSlug}</span>
            <span>$</span>{' '}
            <span className="inline-block w-2 h-3.5 align-middle animate-pulse motion-reduce:animate-none" style={{ background: ACCENT }} aria-hidden="true" />
          </div>
          {previewMode ? (
            <span>Built with HailMary</span>
          ) : (
            <Link
              to="/"
              className="hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{ color: DIM, outlineColor: ACCENT }}
            >
              Built with HailMary
            </Link>
          )}
        </footer>
      </div>
    </div>
  );
}
