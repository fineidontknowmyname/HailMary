import { Suspense, lazy, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Loader2, UserX, AlertCircle } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { ApiErrorMessage } from '../components/ui/ApiErrorMessage';
import { resolveThemeId } from '../components/portfolio-templates/types';
import type { PublicProfile, PublicProject } from '../components/portfolio-templates/types';

const EditorialTemplate = lazy(() => import('../components/portfolio-templates/EditorialTemplate'));
const MinimalTemplate = lazy(() => import('../components/portfolio-templates/MinimalTemplate'));
const TerminalTemplate = lazy(() => import('../components/portfolio-templates/TerminalTemplate'));

interface PortfolioResponse {
  profile: PublicProfile;
  projects: PublicProject[];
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

  if (loading) return <StatusScreen tone="loading" title="Loading portfolio…" message="" />;
  if (loadError) return <div className="max-w-xl mx-auto p-8"><ApiErrorMessage error={loadError} onRetry={() => setLoadAttempt(value => value + 1)} /><Link to="/">Back to HailMary</Link></div>;
  if (notFound || !data) {
    return (
      <StatusScreen
        tone="notfound"
        title={`No portfolio at @${username}`}
        message="This operative hasn't claimed this handle, or hasn't published a portfolio yet."
      />
    );
  }

  const themeId = resolveThemeId(data.profile.portfolio_theme);
  const Template = themeId === 'minimal' ? MinimalTemplate : themeId === 'terminal' ? TerminalTemplate : EditorialTemplate;

  return (
    <Suspense fallback={<StatusScreen tone="loading" title="Loading portfolio…" message="" />}>
      <Template profile={data.profile} projects={data.projects} />
    </Suspense>
  );
}
