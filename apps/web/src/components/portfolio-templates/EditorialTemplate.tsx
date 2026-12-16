import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  Github,
  Linkedin,
  Twitter,
  Globe,
  MapPin,
  ExternalLink,
  Code2,
  Sun,
  Moon,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { ProjectStatus } from '../../types/project';
import { PublishedEvidence } from './PublishedEvidence';
import { getContactLinks, getInitials, safeExternalHref, vp, type ContactLinkItem } from './portfolioUtils';
import type { PortfolioTemplateProps, PublicProject } from './types';

const INDIGO = '#4B3CE0';
const LIME = '#D4F547';
const INK = '#1E1B4B';
const THEME_STORAGE_KEY = 'hailmary:portfolio-theme';

interface SectionTheme {
  pageBg: string;
  cardBg: string;
  featuredCardBg: string;
  cardBorder: string;
  featuredBorder: string;
  heading: string;
  body: string;
  bodyMuted: string;
  pillBorder: string;
  pillText: string;
  pillHoverBg: string;
  pillHoverText: string;
  indigoTintBg: string;
  indigoTintText: string;
  outcomeBg: string;
  outcomeText: string;
  outcomeBorder: string;
  demoBg: string;
  demoText: string;
  codeBg: string;
  codeText: string;
  codeBorder: string;
  notStartedBorder: string;
  notStartedText: string;
  notStartedBg: string;
  dividerBorder: string;
  focusRing: string;
}

const LIGHT_THEME: SectionTheme = {
  pageBg: '#F5F5F7',
  cardBg: '#FFFFFF',
  featuredCardBg: '#FFFFFF',
  cardBorder: '#D9DCEB',
  featuredBorder: INDIGO,
  heading: INK,
  body: '#3C4063',
  bodyMuted: '#53587A',
  pillBorder: '#C7CBE0',
  pillText: INK,
  pillHoverBg: INDIGO,
  pillHoverText: '#FFFFFF',
  indigoTintBg: '#EDEBFF',
  indigoTintText: '#3527B8',
  outcomeBg: '#F1F8CC',
  outcomeText: '#263200',
  outcomeBorder: '#C6DC56',
  demoBg: INDIGO,
  demoText: '#FFFFFF',
  codeBg: '#FFFFFF',
  codeText: INK,
  codeBorder: '#C7CBE0',
  notStartedBorder: '#C7CBE0',
  notStartedText: '#53587A',
  notStartedBg: '#FFFFFF',
  dividerBorder: '#E6E8F2',
  focusRing: '#1D4ED8',
};

const DARK_THEME: SectionTheme = {
  pageBg: '#121022',
  cardBg: '#1B1832',
  featuredCardBg: '#201C3B',
  cardBorder: '#322E59',
  featuredBorder: LIME,
  heading: '#F5F3FF',
  body: '#D0CCF0',
  bodyMuted: '#ABA6D6',
  pillBorder: '#47427A',
  pillText: '#F5F3FF',
  pillHoverBg: LIME,
  pillHoverText: INK,
  indigoTintBg: 'rgba(95, 82, 235, 0.28)',
  indigoTintText: '#D7D1FF',
  outcomeBg: 'rgba(212, 245, 71, 0.14)',
  outcomeText: '#E2FC74',
  outcomeBorder: 'rgba(212, 245, 71, 0.4)',
  demoBg: LIME,
  demoText: INK,
  codeBg: '#252145',
  codeText: '#F5F3FF',
  codeBorder: '#4F4985',
  notStartedBorder: '#47427A',
  notStartedText: '#ABA6D6',
  notStartedBg: 'transparent',
  dividerBorder: '#2E2A54',
  focusRing: LIME,
};

function getInitialTheme(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'dark') return true;
    if (stored === 'light') return false;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  } catch {
    return false;
  }
}

function linkIcon(key: ContactLinkItem['key']) {
  if (key === 'github') return <Github className="h-4 w-4 shrink-0" aria-hidden="true" />;
  if (key === 'linkedin') return <Linkedin className="h-4 w-4 shrink-0" aria-hidden="true" />;
  if (key === 'twitter') return <Twitter className="h-4 w-4 shrink-0" aria-hidden="true" />;
  if (key === 'leetcode' || key === 'hackerrank') return <Code2 className="h-4 w-4 shrink-0" aria-hidden="true" />;
  return <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />;
}

function DotGrid({ className, style, color, cols = 6, rows = 7, gap = 9 }: {
  className?: string; style?: React.CSSProperties; color: string; cols?: number; rows?: number; gap?: number;
}) {
  const dots = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      dots.push(<circle key={`${r}-${c}`} cx={c * gap + gap / 2} cy={r * gap + gap / 2} r="1.5" fill={color} />);
    }
  }
  return (
    <svg className={className} style={style} width={cols * gap} height={rows * gap} viewBox={`0 0 ${cols * gap} ${rows * gap}`} aria-hidden="true">
      {dots}
    </svg>
  );
}

function statusBadgeStyle(status: ProjectStatus, theme: SectionTheme): React.CSSProperties {
  if (status === 'Ongoing') return { background: LIME, color: INK };
  if (status === 'Finished') return { background: INDIGO, color: '#FFFFFF' };
  return { background: theme.notStartedBg, color: theme.notStartedText, border: `1px solid ${theme.notStartedBorder}` };
}

function ProjectTile({
  project,
  theme,
  previewMode,
}: {
  project: PublicProject;
  theme: SectionTheme;
  previewMode?: boolean;
}) {
  const demoHref = safeExternalHref(project.live_url);
  const codeHref = safeExternalHref(project.github_url);
  const isFeatured = Boolean(project.featured);

  return (
    <article
      className="flex flex-col min-w-0 border transition-colors"
      style={{
        borderColor: isFeatured ? theme.featuredBorder : theme.cardBorder,
        borderLeftWidth: isFeatured ? 4 : 1,
        background: isFeatured ? theme.featuredCardBg : theme.cardBg,
      }}
    >
      <div className="px-5 pt-5 pb-3 sm:px-6 sm:pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {isFeatured && (
              <span
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider"
                style={{ background: LIME, color: INK }}
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Featured
              </span>
            )}
            <span
              className="inline-block px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider"
              style={statusBadgeStyle(project.status, theme)}
            >
              {project.status}
            </span>
          </div>
        </div>

        <h3
          className="mt-3 text-lg font-bold leading-snug break-words"
          style={{ color: theme.heading, fontFamily: 'Sora, Manrope, sans-serif' }}
        >
          {project.title}
        </h3>

        {(demoHref || codeHref) && (
          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            {demoHref && (
              <a
                href={demoHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={previewMode ? (e) => e.preventDefault() : undefined}
                aria-label={`Demo for ${project.title}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                style={{ background: theme.demoBg, color: theme.demoText, outlineColor: theme.focusRing }}
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Demo
              </a>
            )}
            {codeHref && (
              <a
                href={codeHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={previewMode ? (e) => e.preventDefault() : undefined}
                aria-label={`Code for ${project.title}`}
                className="inline-flex items-center gap-1.5 border px-3.5 py-2 text-xs font-bold transition-opacity hover:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                style={{
                  background: theme.codeBg,
                  color: theme.codeText,
                  borderColor: theme.codeBorder,
                  outlineColor: theme.focusRing,
                }}
              >
                <Github className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Code
              </a>
            )}
          </div>
        )}
      </div>

      {project.public_summary && (
        <p className="px-5 pb-3 sm:px-6 text-sm leading-relaxed break-words" style={{ color: theme.body }}>
          {project.public_summary}
        </p>
      )}

      {project.metrics && (
        <div className="px-5 pb-3 sm:px-6">
          <div
            className="flex items-start gap-2 border px-3 py-2 text-xs font-semibold break-words"
            style={{
              background: theme.outcomeBg,
              color: theme.outcomeText,
              borderColor: theme.outcomeBorder,
            }}
          >
            <TrendingUp className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>Outcome: {project.metrics}</span>
          </div>
        </div>
      )}

      {project.tech_stack.length > 0 && (
        <div className="mt-auto px-5 pt-1 pb-5 sm:px-6 flex flex-wrap gap-1.5">
          {project.tech_stack.map((tech, idx) => (
            <span
              key={`${tech}-${idx}`}
              className="px-2 py-0.5 text-[11px] font-semibold break-words"
              style={{ background: theme.indigoTintBg, color: theme.indigoTintText }}
            >
              {tech}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}

export default function EditorialTemplate({
  profile,
  projects,
  evidence = [],
  viewport = 'auto',
  previewMode = false,
}: PortfolioTemplateProps) {
  const [dark, setDark] = useState<boolean>(getInitialTheme);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (previewMode) return;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, dark ? 'dark' : 'light');
    } catch {
      // Ignore storage failures in private browsing.
    }
  }, [dark, previewMode]);

  const theme = useMemo(() => (dark ? DARK_THEME : LIGHT_THEME), [dark]);
  const displayName = (profile.name || '').trim() || (profile.username ? `@${profile.username}` : 'Your Name');
  const initials = getInitials(profile.name, profile.username);
  const contactLinks = useMemo(() => getContactLinks(profile), [profile]);
  const photoSrc = profile.photo?.src || null;

  const isForcedDesktop = viewport === 'desktop';
  const isForcedMobile = viewport === 'mobile';

  const heroContainerBg = vp(
    viewport,
    'bg-[#4B3CE0] lg:bg-[linear-gradient(to_right,#4B3CE0_0%,#4B3CE0_68%,#D4F547_68%,#D4F547_100%)]',
    'bg-[#4B3CE0] bg-[linear-gradient(to_right,#4B3CE0_0%,#4B3CE0_68%,#D4F547_68%,#D4F547_100%)]',
    'bg-[#4B3CE0]',
  );

  const heroPad = vp(
    viewport,
    'px-5 pt-5 pb-7 sm:px-8 sm:pt-7 sm:pb-9 lg:px-14 lg:pt-8 lg:pb-14',
    'px-8 pt-7 pb-10',
    'px-5 pt-5 pb-7',
  );

  const heroRowLayout = vp(
    viewport,
    'flex flex-col lg:flex-row lg:items-center gap-6 lg:gap-12',
    'flex flex-row items-center gap-7',
    'flex flex-col gap-5',
  );

  const contentPad = vp(
    viewport,
    'px-5 py-8 sm:px-8 sm:py-12 lg:px-14 lg:py-14 space-y-10 sm:space-y-12',
    'px-8 py-10 space-y-10',
    'px-5 py-7 space-y-8',
  );

  const projectGridCols = vp(
    viewport,
    'grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6',
    'grid grid-cols-2 gap-6',
    'grid grid-cols-1 gap-4',
  );

  const MotionWrap = reducedMotion || previewMode ? 'div' : motion.div;
  const motionHeroProps =
    reducedMotion || previewMode
      ? {}
      : { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.4 } };

  return (
    <div style={{ fontFamily: 'Manrope, sans-serif', background: theme.pageBg, minHeight: previewMode ? '100%' : '100vh' }}>
      <header className={`relative overflow-hidden ${heroContainerBg}`}>
        <div className={`relative max-w-6xl mx-auto ${heroPad}`}>
          {/* Top utility bar: handle + contrast-safe dark/light toggle */}
          <div className="flex items-center justify-between gap-3">
            {profile.username ? (
              <span
                className="text-sm sm:text-base font-bold lowercase tracking-tight break-all"
                style={{ color: LIME, fontFamily: 'Sora, Manrope, sans-serif' }}
              >
                @{profile.username}
              </span>
            ) : (
              <span className="text-xs font-semibold uppercase tracking-wider text-white/80">
                Draft portfolio
              </span>
            )}

            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-pressed={dark}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-transform active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{
                background: INK,
                color: LIME,
                borderColor: 'rgba(255,255,255,0.28)',
                outlineColor: LIME,
              }}
            >
              {dark ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>

          {/* Hero body: compact on mobile so visitors reach Selected Work immediately */}
          <div className={`mt-5 ${vp(viewport, 'lg:mt-10', 'mt-10', 'mt-5')} ${heroRowLayout}`}>
            <MotionWrap className="flex-1 min-w-0" {...motionHeroProps}>
              <div className="flex items-start gap-4">
                {/* Compact mobile avatar (shown on mobile; desktop uses large editorial frame on right) */}
                {!isForcedDesktop && (
                  <div
                    className={`shrink-0 overflow-hidden border-2 border-white/80 flex items-center justify-center ${
                      isForcedMobile ? 'h-16 w-16' : 'h-16 w-16 sm:h-20 sm:w-20 lg:hidden'
                    }`}
                    style={{ background: INK }}
                  >
                    {photoSrc ? (
                      <img
                        src={photoSrc}
                        alt={displayName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span
                        className="text-xl font-extrabold"
                        style={{ color: LIME, fontFamily: 'Sora, Manrope, sans-serif' }}
                      >
                        {initials}
                      </span>
                    )}
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <h1
                    className="font-extrabold leading-[1.06] text-white [overflow-wrap:break-word]"
                    style={{
                      fontFamily: 'Sora, Manrope, sans-serif',
                      fontSize: isForcedMobile
                        ? 'clamp(1.65rem, 6vw, 2.2rem)'
                        : isForcedDesktop
                          ? 'clamp(1.85rem, 2.3vw, 2.5rem)'
                          : 'clamp(1.75rem, 4.4vw, 3.5rem)',
                    }}
                  >
                    <span style={{ color: LIME }}>{displayName}</span>
                    <span className="text-white">.</span>
                  </h1>

                  {profile.headline && (
                    <p className="mt-1.5 text-sm sm:text-lg font-semibold text-white break-words">
                      {profile.headline}
                    </p>
                  )}
                </div>
              </div>

              {profile.bio && (
                <p className="mt-3.5 max-w-xl text-sm sm:text-base leading-relaxed text-[#F3F2FF] break-words">
                  {profile.bio}
                </p>
              )}

              {profile.location && (
                <p className="mt-3 flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#E4E1FF] break-words">
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{profile.location}</span>
                </p>
              )}
            </MotionWrap>

            {/* Desktop editorial portrait / initials frame */}
            {!isForcedMobile && (
              <div
                className={`relative shrink-0 mr-4 ${isForcedDesktop ? 'block' : 'hidden lg:block'}`}
              >
                <div
                  className="absolute pointer-events-none"
                  style={{ top: 12, left: 12, width: '100%', height: '100%', border: '2px solid rgba(255,255,255,0.85)' }}
                />
                <div
                  className={`relative flex items-center justify-center overflow-hidden ${isForcedDesktop ? 'w-[164px] h-[196px]' : 'w-[210px] h-[248px]'}`}
                  style={{ background: INK }}
                >
                  {photoSrc ? (
                    <img
                      src={photoSrc}
                      alt={displayName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span
                      className="font-extrabold select-none"
                      style={{ color: LIME, fontFamily: 'Sora, Manrope, sans-serif', fontSize: '4.5rem', lineHeight: 1 }}
                    >
                      {initials}
                    </span>
                  )}
                </div>
                <DotGrid className="absolute pointer-events-none" style={{ top: -28, right: -28 }} color={LIME} />
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="relative overflow-hidden transition-colors duration-300" style={{ background: theme.pageBg }}>
        <div className={`relative max-w-6xl mx-auto ${contentPad}`}>
          {/* Contact Links — hidden when empty */}
          {contactLinks.length > 0 && (
            <nav aria-label="Contact links">
              <ul className="flex flex-wrap gap-2.5">
                {contactLinks.map((item) => (
                  <li key={item.key}>
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={previewMode ? (e) => e.preventDefault() : undefined}
                      className="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs sm:text-sm font-semibold transition-colors hover:opacity-85 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 break-all"
                      style={{
                        borderColor: theme.pillBorder,
                        color: theme.pillText,
                        background: theme.cardBg,
                        outlineColor: theme.focusRing,
                      }}
                    >
                      {linkIcon(item.key)}
                      <span>{item.kind === 'platform' ? `${item.label} · ${item.display}` : item.label}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          )}

          {/* Selected Work (server order preserved) */}
          <section aria-label="Selected work">
            <div className="flex items-baseline justify-between gap-4 mb-5">
              <h2
                className="text-xs font-bold uppercase tracking-[0.2em]"
                style={{ color: dark ? LIME : '#3527B8', fontFamily: 'Sora, Manrope, sans-serif' }}
              >
                Selected Work
              </h2>
              {projects.length > 0 && (
                <span className="text-xs font-semibold" style={{ color: theme.bodyMuted }}>
                  {projects.length} {projects.length === 1 ? 'project' : 'projects'}
                </span>
              )}
            </div>

            {projects.length === 0 ? (
              <p
                className="text-sm px-6 py-10 text-center border border-dashed"
                style={{ color: theme.bodyMuted, borderColor: theme.cardBorder, background: theme.cardBg }}
              >
                No public projects selected yet.
              </p>
            ) : (
              <div className={projectGridCols}>
                {projects.map((project) => (
                  <ProjectTile key={project.id} project={project} theme={theme} previewMode={previewMode} />
                ))}
              </div>
            )}
          </section>

          {/* Reviewed Evidence — hidden when empty */}
          <PublishedEvidence evidence={evidence} variant="editorial" dark={dark} viewport={viewport} />

          {/* Secondary Attribution Footer */}
          <footer className="pt-6 border-t flex items-center justify-between gap-4 text-xs" style={{ borderColor: theme.dividerBorder, color: theme.bodyMuted }}>
            <span>{displayName}</span>
            {previewMode ? (
              <span>Built with HailMary</span>
            ) : (
              <Link
                to="/"
                className="hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                style={{ color: theme.bodyMuted, outlineColor: theme.focusRing }}
              >
                Built with HailMary
              </Link>
            )}
          </footer>
        </div>
      </main>
    </div>
  );
}
