import type { ShowcaseClaim } from '@hailmary/types/src/evidenceShowcase';
import { Suspense, lazy, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Loader2, UserX, AlertCircle } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { ApiErrorMessage } from '../components/ui/ApiErrorMessage';
import { PageMetadata } from '../components/PageMetadata';
import { RESERVED_HANDLES } from '@hailmary/types/pageCatalog.cjs';
import { AppLayout } from '../navigation/AppLayout';
import NotFoundPage from './NotFoundPage';
import { resolveThemeId } from '../components/portfolio-templates/types';
import type { PublicProfile, PublicProject } from '../components/portfolio-templates/types';

const EditorialTemplate = lazy(() => import('../components/portfolio-templates/EditorialTemplate'));
const MinimalTemplate = lazy(() => import('../components/portfolio-templates/MinimalTemplate'));
const TerminalTemplate = lazy(() => import('../components/portfolio-templates/TerminalTemplate'));

interface PortfolioResponse {
  profile: PublicProfile;
  projects: PublicProject[];
  evidence?: ShowcaseClaim[];
}

function StatusScreen({ title, message, tone }: { title: string; message: string; tone: 'loading' | 'error' | 'notfound' }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 text-center px-4" style={{ background: 'var(--bg)', color: 'var(--ink)' }}>
      {tone === 'loading' && <Loader2 className="h-8 w-8 animate-spin" style={{ color: 'var(--red)' }} />}
      {tone === 'error' && <AlertCircle className="h-10 w-10" style={{ color: 'var(--red)' }} />}
      {tone === 'notfound' && <UserX className="h-10 w-10" style={{ color: 'var(--muted)' }} />}
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="text-sm max-w-sm" style={{ color: 'var(--muted)' }}>{message}</p>
      <Link to="/" className="text-sm font-semibold hover:underline" style={{ color: 'var(--red)' }}>
        ← Back to HailMary
      </Link>
    </div>
  );
}

export default function PublicProfileView() {
  const { pathname } = useLocation();
  const { username } = useParams<{ username: string }>();
  const [data, setData] = useState<PortfolioResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<unknown>(null);

  const [loadAttempt, setLoadAttempt] = useState(0);
  useEffect(() => {
    if (!username) {
      setLoading(false);
      setNotFound(true);
      return;
    }

    let cancelled = false;
    let controller: AbortController | null = null;
    setData(null);

    async function loadPortfolio() {
      controller?.abort();
      const request = new AbortController();
      controller = request;
      setLoading(true);
      setNotFound(false);
      setLoadError(null);
      try {
        const result = await api.get<PortfolioResponse>(`/api/portfolio/${encodeURIComponent(username!)}`, { signal: request.signal });
        const textFields = ['name', 'location', 'bio', 'github_url', 'linkedin_url', 'twitter_url', 'reddit_url', 'website_url', 'leetcode_username', 'hackerrank_username', 'portfolio_theme'] as const;
        if (!result?.profile || typeof result.profile.username !== 'string' ||
          !textFields.every(key => result.profile[key] == null || typeof result.profile[key] === 'string') ||
          (result.evidence!==undefined&&(!Array.isArray(result.evidence)||!result.evidence.every(c=>c&&['competency','project'].includes(c.kind)&&[c.title,c.detail,c.version].every(v=>typeof v==='string')))) ||
          !Array.isArray(result.projects) || !result.projects.every(project =>
            project && typeof project.id === 'string' && typeof project.title === 'string' &&
            typeof project.status === 'string' && Array.isArray(project.tech_stack) &&
            project.tech_stack.every(value => typeof value === 'string') &&
            ['public_summary', 'metrics', 'github_url', 'live_url', 'created_at'].every(key =>
              project[key as keyof PublicProject] == null || typeof project[key as keyof PublicProject] === 'string'))) {
          throw new ApiError('The portfolio service returned an invalid response.', 502, 'INVALID_RESPONSE', undefined, { retryable: true });
        }
        if (!cancelled && !request.signal.aborted) setData(result);
      } catch (err) {
        if (cancelled || request.signal.aborted) return;
        if (err instanceof ApiError && err.status === 404) {
          setNotFound(true);
        } else {
          setLoadError(err);
        }
      } finally {
        if (!cancelled && !request.signal.aborted) setLoading(false);
      }
    }

    loadPortfolio();
    const refreshVisiblePortfolio = () => {
      if (document.visibilityState === 'visible') loadPortfolio();
    };
    window.addEventListener('focus', refreshVisiblePortfolio);
    document.addEventListener('visibilitychange', refreshVisiblePortfolio);
    return () => {
      cancelled = true;
      controller?.abort();
      window.removeEventListener('focus', refreshVisiblePortfolio);
      document.removeEventListener('visibilitychange', refreshVisiblePortfolio);
    };
  }, [username, loadAttempt]);

  if (loading) return <><PageMetadata title="Loading portfolio" description="Loading a published HailMary portfolio." privatePage /><StatusScreen tone="loading" title="Loading portfolio." message="" /></>;
  if (loadError) return <div className="max-w-xl mx-auto p-8" style={{ color: 'var(--ink)' }}>
    <PageMetadata title="Portfolio unavailable" description="This portfolio could not be loaded. Try again or return to the library." privatePage />
    <h1 className="text-2xl mb-4">Portfolio temporarily unavailable</h1>
    <p className="mb-4">The service could not load this portfolio. This does not mean the portfolio is missing.</p>
    <ApiErrorMessage error={loadError} onRetry={() => setLoadAttempt(value => value + 1)} />
    <Link className="reference-outline inline-flex p-3 mt-4" to="/">Browse the library</Link>
  </div>;
  if (notFound || !data) {
    if (!pathname.startsWith('/u/') && RESERVED_HANDLES.includes(username?.toLowerCase() ?? '')) return <>
      <PageMetadata title="Page not found" description="This HailMary page could not be found. Return to the library or tutorials." privatePage />
      <AppLayout><NotFoundPage /></AppLayout>
    </>;
    return <><PageMetadata title="Portfolio not found" description="No published portfolio is available at this handle." privatePage />
      <StatusScreen tone="notfound" title={`No portfolio at @${username}`} message="No published portfolio is available at this handle." />
    </>;
  }

  const themeId = resolveThemeId(data.profile.portfolio_theme);
  const Template = themeId === 'minimal' ? MinimalTemplate : themeId === 'terminal' ? TerminalTemplate : EditorialTemplate;

  return (
    <>
    <PageMetadata title={`${data.profile.name || `@${username}`} — Portfolio`} description="Explore a published project portfolio on HailMary." path={pathname} />
    <Suspense fallback={<StatusScreen tone="loading" title="Loading portfolio…" message="" />}>
      <Template profile={data.profile} projects={data.projects} evidence={data.evidence??[]} />
    </Suspense>
    </>
  );
}
