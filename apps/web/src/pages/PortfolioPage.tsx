import { EvidenceShowcase } from '../components/EvidenceShowcase';
import type { ShowcaseClaim } from '@hailmary/types/src/evidenceShowcase';
import { portfolioPath } from '@hailmary/types/pageCatalog.cjs';
import { requestAuth } from '../auth/authFlow';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Copy, ExternalLink, Loader2, User, Briefcase, Folder } from 'lucide-react';
import { useAuth } from '../auth/useAuth';
import { fetchProfile, upsertProfile } from '../lib/profile';
import type { UserProfile } from '../types/profile';
import { InViewFade } from '../components/ui/InViewFade';
import { PORTFOLIO_THEMES, resolveThemeId } from '../components/portfolio-templates/types';
import { useAppTheme } from '../lib/ThemeProvider';
import { StatusMessage } from '../components/ui/StatusMessage';
import { api } from '../lib/api';
import type { PublicProfile, PublicProject } from '../components/portfolio-templates/types';

interface PublicationPreview {
  published: boolean;
  profile: PublicProfile;
  projects: PublicProject[];
  evidence?: ShowcaseClaim[];
}

export default function PortfolioPage() {
  const { theme } = useAppTheme();
  const { user, isLoggedIn } = useAuth();
  const [profile, setProfile] = useState<Partial<UserProfile> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const invalidatePreview=useCallback(()=>setPreview(null),[]);
  const [savingTheme, setSavingTheme] = useState(false);
  const [preview, setPreview] = useState<PublicationPreview | null>(null);
  const [publicationBusy, setPublicationBusy] = useState(false);
  const [publicationMessage, setPublicationMessage] = useState<string | null>(null);

  async function loadPreview() {
    setPublicationBusy(true);
    setError(null);
    try {
      setPreview(await api.get<PublicationPreview>('/api/portfolio/preview/current'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load publication preview.');
    } finally {
      setPublicationBusy(false);
    }
  }

  async function setPublished(published: boolean) {
    if (published && !preview) return;
    setPublicationBusy(true);
    setError(null);
    setPublicationMessage(null);
    try {
      await api.put('/api/profile', { portfolio_published: published });
      setProfile(current => ({ ...current, portfolio_published: published }));
      setPreview(null);
      if (published) {
        try {
          await api.get<Omit<PublicationPreview, 'published'>>(`/api/portfolio/${encodeURIComponent(username)}`, { retry: true });
          setPublicationMessage('Portfolio published and its public webpage is available.');
        } catch {
          setError('Portfolio was published, but its public webpage could not be verified. Retry opening it before sharing the link.');
        }
      } else {
        setPublicationMessage('Portfolio unpublished. Its public webpage is no longer available.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change portfolio visibility.');
    } finally {
      setPublicationBusy(false);
    }
  }

  const activeTheme = resolveThemeId(profile?.portfolio_theme);

  async function selectTheme(themeId: string) {
    if (!user || savingTheme || themeId === activeTheme) return;
    setSavingTheme(true);
    const prev = profile;
    setProfile({ ...(profile ?? {}), portfolio_theme: themeId });
    setError(null);
    try {
      const { error: saveError } = await upsertProfile(user.id, { portfolio_theme: themeId });
      if (saveError) throw new Error(saveError);
      setPreview(null);
    } catch (saveError) {
      setProfile(prev);
      setError(saveError instanceof Error ? saveError.message : 'Failed to save portfolio theme.');
    } finally {
      setSavingTheme(false);
    }
  }

  useEffect(() => {
    if (!isLoggedIn || !user) {
      setLoading(false);
      return;
    }

    async function loadProfile() {
      setLoading(true);
      setError(null);

      try {
        const data = await fetchProfile();
        setProfile(data || {});
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load portfolio profile');
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, [isLoggedIn, user]);

  const username = useMemo(() => {
    return (
      profile?.username || ''
    );
  }, [profile?.username]);

  const shareableLink = username ? `${window.location.origin}${portfolioPath(username)}` : '';

  async function copyShareableLink() {
    try {
      await navigator.clipboard.writeText(shareableLink);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch (copyError) {
      setError(copyError instanceof Error ? copyError.message : 'Unable to copy the portfolio link.');
    }
  }

  if (!isLoggedIn) {
    return (
      <div className="min-h-full flex flex-col items-center justify-center text-center px-4" style={{ background: theme.bgBase }}>
        <h1 className="text-2xl font-bold mb-3" style={{ color: theme.heading }}>Portfolio Control Center</h1>
        <p className="text-sm font-mono mb-6 max-w-sm" style={{ color: theme.muted }}>
          Sign in to view your live portfolio link.
        </p>
        <button
          onClick={() => requestAuth()}
          className="px-6 py-3 rounded-lg text-sm font-bold transition-colors"
          style={{ background: theme.accentText, color: theme.bgBase }}
        >
          Sign in
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-full flex flex-col items-center justify-center gap-4" style={{ background: theme.bgBase }}>
        <Loader2 className="h-8 w-8 animate-spin" style={{ color: theme.accentText }} />
        <p className="text-sm font-mono" style={{ color: theme.muted }}>Loading portfolio link...</p>
      </div>
    );
  }

  if (!shareableLink) {
    return (
      <div className="min-h-full flex flex-col items-center justify-center gap-3 text-center px-4" style={{ background: theme.bgBase }}>
        <AlertCircle className="h-10 w-10 text-red-400" />
        <p className="text-sm font-mono text-red-400 max-w-md">
          {error || 'Add a username in your profile to publish your portfolio.'}
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-full p-8" style={{ color: theme.heading }}>
      <div className="max-w-3xl">
        <h1 className="text-3xl font-bold mb-2" style={{ color: theme.heading }}>Portfolio Control Center</h1>
        <p className="mb-8" style={{ color: theme.muted }}>Choose when to publish your public profile and selected projects. Working notes and learning records stay private.</p>

        {error && <StatusMessage tone="error" message={error} onDismiss={() => setError(null)} />}
        {publicationMessage && <StatusMessage tone="success" message={publicationMessage} onDismiss={() => setPublicationMessage(null)} />}

        <div className="reference-panel p-6 space-y-6">
          <section className="space-y-3" aria-label="Portfolio publication">
            <h2 className="font-semibold">{profile?.portfolio_published ? 'Portfolio is public' : 'Portfolio is private'}</h2>
            <p className="text-sm">Review the saved public fields before publishing. Existing working notes are never copied into public summaries. Selected project titles, status, metrics, technologies, links, IDs, and dates are public when published.</p>
            <div className="flex flex-wrap gap-3">
              <button type="button" className="reference-outline px-4 py-2" disabled={publicationBusy} onClick={loadPreview}>Review public fields</button>
              <button type="button" className="reference-primary px-4 py-2" disabled={publicationBusy || (!profile?.portfolio_published && !preview)} onClick={() => setPublished(!profile?.portfolio_published)}>
                {publicationBusy ? 'Saving or loading...' : profile?.portfolio_published ? 'Unpublish portfolio' : 'Publish portfolio'}
              </button>
            </div>
            {preview && (
              <details open className="reference-panel p-4">
                <summary>Saved public payload preview</summary>
                <pre className="text-xs whitespace-pre-wrap break-all mt-3">{JSON.stringify({ profile: preview.profile, projects: preview.projects, evidence: preview.evidence??[] }, null, 2)}</pre>
              </details>
            )}
          </section>
          <EvidenceShowcase key={user?.id} target="portfolio" onChange={invalidatePreview} />
          <div>
            <h3 className="font-semibold mb-2" style={{ color: theme.accentText }}>{profile?.portfolio_published ? 'Your Public Link' : 'Reserved portfolio address'}</h3>
            <div className="flex flex-col gap-3 p-3 border sm:flex-row sm:items-center" style={{ background: theme.inputBg, borderColor: theme.cardBorder }}>
              <code className="flex-1 break-all text-sm" style={{ color: theme.body }}>{shareableLink}</code>
              <button
                onClick={copyShareableLink}
                aria-live="polite"
                className="reference-outline inline-flex items-center justify-center gap-2 text-sm px-3 py-2"
                style={{ background: theme.cardBg, color: theme.heading, border: `1px solid ${theme.cardBorder}` }}
              >
                <Copy className="h-4 w-4" />
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            {!profile?.portfolio_published && <p className="mt-2 text-sm" style={{ color: theme.muted }}>This address will show a not-found page until you review the public fields and publish the portfolio.</p>}
          </div>

          <div className="pt-6 border-t" style={{ borderColor: theme.cardBorder }}>
            <h3 className="text-sm font-semibold mb-1" style={{ color: theme.heading }}>Theme</h3>
            <p className="text-xs mb-4" style={{ color: theme.muted }}>How your public portfolio page looks. Applies immediately.</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {PORTFOLIO_THEMES.map((t) => {
                const selected = t.id === activeTheme;
                return (
                  <button
                    key={t.id}
                    onClick={() => selectTheme(t.id)}
                    disabled={savingTheme}
                    className="reference-panel p-4 text-left transition-colors disabled:opacity-60"
                    style={{
                      background: selected ? theme.accentSoftBg : theme.bgBase,
                      borderColor: selected ? theme.accentText : theme.cardBorder,
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold" style={{ color: theme.heading }}>{t.label}</span>
                      {selected && <span className="text-xs font-mono" style={{ color: theme.accentText }}>active</span>}
                    </div>
                    <p className="mt-1 text-xs" style={{ color: theme.muted }}>{t.blurb}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-6 border-t" style={{ borderColor: theme.cardBorder }}>
            <h3 className="text-sm font-semibold mb-4" style={{ color: theme.heading }}>Data Sources</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <InViewFade delay={0}>
                <div className="border p-4 flex items-start gap-3" style={{ background: theme.bgBase, borderColor: theme.cardBorder }}>
                  <div className="p-2 rounded-lg shrink-0" style={{ background: theme.accentSoftBg }}>
                    <User className="h-5 w-5" style={{ color: theme.accentText }} />
                  </div>
                  <div>
                    <div className="text-sm font-medium" style={{ color: theme.heading }}>Global Profile</div>
                    <div className="text-xs font-mono mt-1 flex items-center gap-1" style={{ color: theme.accentText }}>
                      <span className="w-1.5 h-1.5 rounded-full" style={{ background: theme.accentText }}></span>
                      Synced
                    </div>
                  </div>
                </div>
              </InViewFade>
              <InViewFade delay={0.1}>
                <div className="border p-4 flex items-start gap-3" style={{ background: theme.bgBase, borderColor: theme.cardBorder }}>
                  <div className="p-2 rounded-lg shrink-0" style={{ background: theme.accentSoftBg }}>
                    <Briefcase className="h-5 w-5" style={{ color: theme.accentText }} />
                  </div>
                  <div>
                    <div className="text-sm font-medium" style={{ color: theme.heading }}>Experience & Education</div>
                    <div className="text-xs font-mono mt-1 flex items-center gap-1" style={{ color: theme.accentText }}>
                      <span className="w-1.5 h-1.5 rounded-full" style={{ background: theme.accentText }}></span>
                      Synced
                    </div>
                  </div>
                </div>
              </InViewFade>
              <InViewFade delay={0.2}>
                <div className="border p-4 flex items-start gap-3" style={{ background: theme.bgBase, borderColor: theme.cardBorder }}>
                  <div className="p-2 rounded-lg shrink-0" style={{ background: theme.accentSoftBg }}>
                    <Folder className="h-5 w-5" style={{ color: theme.accentText }} />
                  </div>
                  <div>
                    <div className="text-sm font-medium" style={{ color: theme.heading }}>Project Incubator</div>
                    <div className="text-xs font-mono mt-1 flex items-center gap-1" style={{ color: theme.accentText }}>
                      <span className="w-1.5 h-1.5 rounded-full" style={{ background: theme.accentText }}></span>
                      Synced
                    </div>
                  </div>
                </div>
              </InViewFade>
            </div>
          </div>

          <div className="pt-6 border-t flex justify-end" style={{ borderColor: theme.cardBorder }}>
            {profile?.portfolio_published ? <a
                href={shareableLink}
                target="_blank"
                rel="noopener noreferrer"
                className="reference-primary inline-flex items-center gap-2 px-6 py-3 font-bold"
              >
                Open Public Portfolio
                <ExternalLink className="h-4 w-4" />
              </a> : <p className="text-sm" style={{ color: theme.muted }}>Publish the portfolio to enable its public webpage.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
