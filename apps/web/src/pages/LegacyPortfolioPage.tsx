import { EvidenceShowcase } from '../components/EvidenceShowcase';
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
import { api, ApiError } from '../lib/api';
import { assertPortfolioResponse, evidenceFingerprint, previewFingerprint, validPortfolioHandle, type PortfolioResponse, type PublicationPreview } from '../lib/portfolio';
import type { ShowcaseClaim } from '@hailmary/types/src/evidenceShowcase';
import { Link } from 'react-router-dom';

export default function PortfolioPage() {
  const {user}=useAuth();
  return <PortfolioWorkspace key={user?.id??'guest'}/>;
}

function PortfolioWorkspace() {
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
  const [statusUnknown,setStatusUnknown]=useState(false);
  const [linkVerified,setLinkVerified]=useState(false);
  const onEvidenceResolved=useCallback((claims:ShowcaseClaim[])=>{
    setPreview(current=>current&&evidenceFingerprint(current.evidence)!==evidenceFingerprint(claims)?null:current);
  },[]);

  async function readPreview(){
    const result=await api.get<PublicationPreview>('/api/portfolio/preview/current');
    assertPortfolioResponse(result);
    if(typeof result.published!=='boolean')throw new ApiError('Portfolio visibility could not be confirmed.',502,'INVALID_RESPONSE');
    return result;
  }
  async function verifyPublic(handle:string, justPublished=false){
    setLinkVerified(false);
    try{
      const result=await api.getPublic<PortfolioResponse>(`/api/portfolio/${encodeURIComponent(handle)}`,{retry:true});
      assertPortfolioResponse(result,handle);
      setLinkVerified(true);
      setPublicationMessage(justPublished?'Portfolio published. Public link verified.':'Public link verified.');
    }catch{
      setError('Portfolio visibility is public, but the public link could not be verified. Use Check public link to retry before sharing.');
    }
  }
  async function refreshStatus(verify=false){
    setPublicationBusy(true);setError(null);setPublicationMessage(null);
    try{
      const saved=await fetchProfile();
      setProfile(saved);setStatusUnknown(false);setPreview(null);setLinkVerified(false);
      if(verify&&saved?.portfolio_published&&validPortfolioHandle(saved.username))await verifyPublic(saved.username);
    }catch(err){setStatusUnknown(true);setError(err instanceof Error?err.message:'Could not check saved portfolio visibility.');}
    finally{setPublicationBusy(false);}
  }

  async function loadPreview() {
    setPublicationBusy(true);
    setError(null);
    setPreview(null);
    try {
      const result=await readPreview();
      setPreview(result);
      setProfile(current=>({...current,username:result.profile.username,portfolio_published:result.published}));
      setStatusUnknown(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load publication preview.');
    } finally {
      setPublicationBusy(false);
    }
  }

  async function setPublished(published: boolean) {
    if (statusUnknown || publicationBusy || (published && !preview)) return;
    setPublicationBusy(true);
    setError(null);
    setPublicationMessage(null);
    try {
      if(published&&preview){
        const fresh=await readPreview();
        if(previewFingerprint(preview)!==previewFingerprint(fresh)){
          setPreview(null);setProfile(current=>({...current,username:fresh.profile.username,portfolio_published:fresh.published}));
          setError('Public fields or visibility changed since your review. Review public fields again before publishing.');
          return;
        }
      }
      let uncertain:ApiError|null=null;
      try{await api.put('/api/profile', { portfolio_published: published });}
      catch(err){if(err instanceof ApiError&&err.outcomeUnknown)uncertain=err;else throw err;}
      let saved:UserProfile|null;
      try{saved=await fetchProfile();}catch{
        setStatusUnknown(true);setPreview(null);setLinkVerified(false);
        setError('The visibility change may have been saved. Check saved status before retrying.');
        return;
      }
      setProfile(saved);setStatusUnknown(false);setLinkVerified(false);
      setPreview(null);
      if(!saved||saved.portfolio_published!==published){
        setError(uncertain?.message??'The saved portfolio visibility did not match your request. Check saved status and review again.');
        return;
      }
      if (published && validPortfolioHandle(saved.username)) {
        await verifyPublic(saved.username,true);
      } else if(published) {
        setError('Portfolio is marked public but needs a valid profile username before the link can be verified.');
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
    if (!user || savingTheme || publicationBusy || themeId === activeTheme) return;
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

    const controller=new AbortController();
    async function loadProfile() {
      setLoading(true);
      setError(null);

      try {
        const data = await fetchProfile({signal:controller.signal});
        if(!controller.signal.aborted)setProfile(data || {});
      } catch (err) {
        if(!controller.signal.aborted)setError(err instanceof Error ? err.message : 'Failed to load portfolio profile');
      } finally {
        if(!controller.signal.aborted)setLoading(false);
      }
    }

    loadProfile();
    return ()=>controller.abort();
  }, [isLoggedIn, user]);

  const username = useMemo(() => {
    return (
      profile?.username || ''
    );
  }, [profile?.username]);

  const shareableLink = validPortfolioHandle(username) ? `${window.location.origin}${portfolioPath(username)}` : '';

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
          {error || (username?'Your saved username is not a valid portfolio address. Choose 3–30 letters, numbers, underscores or hyphens in your profile.':'Add a username in your profile to publish your portfolio.')}
        </p>
        <Link className="reference-outline px-4 py-2" to="/profile">Edit profile</Link>
        {profile?.portfolio_published&&!statusUnknown&&<button className="reference-outline px-4 py-2" disabled={publicationBusy} onClick={()=>void setPublished(false)}>Unpublish portfolio</button>}
        {error&&<button className="reference-outline px-4 py-2" disabled={publicationBusy} onClick={()=>void refreshStatus()}>Reload profile</button>}
      </div>
    );
  }

  return (
    <div className="min-h-full p-4 sm:p-8" style={{ color: theme.heading }}>
      <div className="max-w-5xl mx-auto">
        <h1 className="text-3xl font-bold mb-2" style={{ color: theme.heading }}>Portfolio</h1>
        <p className="mb-8" style={{ color: theme.muted }}>Manage your public profile and selected projects.</p>

        {error && <StatusMessage tone="error" message={error} onDismiss={() => setError(null)} />}
        {publicationMessage && <StatusMessage tone="success" message={publicationMessage} onDismiss={() => setPublicationMessage(null)} />}

        <div className="reference-panel p-6 space-y-6">
          <section className="space-y-3" aria-label="Portfolio publication">
            <h2 className="font-semibold">{statusUnknown?'Portfolio visibility needs checking':profile?.portfolio_published ? 'Portfolio is public' : 'Portfolio is private'}</h2>
            <p className="text-sm" style={{color:theme.muted}}>Preview what others will see before publishing. Private working notes stay private.</p>
            <div className="flex flex-wrap gap-3">
              <button type="button" className="reference-outline px-4 py-2" disabled={publicationBusy||savingTheme} onClick={loadPreview}>Review public fields</button>
              <button type="button" className="reference-primary px-4 py-2" disabled={publicationBusy || savingTheme||statusUnknown||(!profile?.portfolio_published && !preview)} onClick={() => setPublished(!profile?.portfolio_published)}>
                {publicationBusy ? 'Saving or loading...' : profile?.portfolio_published ? 'Unpublish portfolio' : 'Publish portfolio'}
              </button>
              {statusUnknown&&<button className="reference-outline px-4 py-2" disabled={publicationBusy} onClick={()=>void refreshStatus(true)}>Check saved status</button>}
              {!statusUnknown&&profile?.portfolio_published&&<button type="button" className="reference-outline px-4 py-2" disabled={publicationBusy} onClick={()=>void refreshStatus(true)}>Check public link</button>}
            </div>
            {!profile?.portfolio_published&&!preview&&!statusUnknown&&<p className="learning-meta">Review your public fields to enable Publish.</p>}
            {linkVerified&&<p className="learning-meta" role="status">Public link verified.</p>}
            {preview && (
              <section className="portfolio-public-preview" aria-label="Public portfolio preview">
                <div className="course-section-title"><h3>Public preview</h3><span className="course-card-status">{preview.projects.length} projects</span></div>
                <h4 className="portfolio-preview-name">{preview.profile.name||preview.profile.username}</h4>
                <p className="learner-secondary">@{preview.profile.username}{preview.profile.location?' · '+preview.profile.location:''}</p>
                {preview.profile.bio&&<p>{preview.profile.bio}</p>}
                <dl className="course-facts">{([
                  ['GitHub',preview.profile.github_url],['LinkedIn',preview.profile.linkedin_url],['Twitter',preview.profile.twitter_url],
                  ['Reddit',preview.profile.reddit_url],['Website',preview.profile.website_url],['LeetCode',preview.profile.leetcode_username],['HackerRank',preview.profile.hackerrank_username]
                ] as const).filter(([,value])=>Boolean(value)).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
                {preview.projects.map(project=><article className="portfolio-preview-project" key={project.id}><div className="course-section-title"><h4>{project.title}</h4><span className="course-card-status">{project.status}</span></div>
                  {project.public_summary&&<p>{project.public_summary}</p>}{project.metrics&&<p>{project.metrics}</p>}
                  <ul className="learner-meta-tags">{project.tech_stack.map((tech,i)=><li key={tech+i}>{tech}</li>)}</ul>
                  {project.github_url&&<p className="text-sm">Repository: {project.github_url}</p>}{project.live_url&&<p className="text-sm">Demo: {project.live_url}</p>}
                </article>)}
                {!!preview.evidence?.length&&<section><h4>Reviewed evidence</h4>{preview.evidence.map((claim,i)=><p key={i}><strong>{claim.title}</strong> · {claim.detail}</p>)}</section>}
                <details className="learner-detail"><summary>Exact public fields</summary><p>Public fields include the selected project IDs, dates, links and metrics shown here.</p><pre className="text-xs whitespace-pre-wrap break-all mt-3">{JSON.stringify({ profile:preview.profile,projects:preview.projects,evidence:preview.evidence??[] },null,2)}</pre></details>
              </section>
            )}
          </section>
          <EvidenceShowcase key={user?.id} target="portfolio" onResolved={onEvidenceResolved} onSelectionChanging={invalidatePreview} disabled={publicationBusy}/>
          <div>
            <h3 className="font-semibold mb-2" style={{ color: theme.accentText }}>{profile?.portfolio_published ? 'Your Public Link' : 'Reserved portfolio address'}</h3>
            <div className="flex flex-col gap-3 p-3 border sm:flex-row sm:items-center" style={{ background: theme.inputBg, borderColor: theme.cardBorder }}>
              <code className="flex-1 break-all text-sm" style={{ color: theme.body }}>{shareableLink}</code>
              <button
                onClick={copyShareableLink}
                disabled={statusUnknown||!profile?.portfolio_published}
                aria-live="polite"
                className="reference-outline inline-flex items-center justify-center gap-2 text-sm px-3 py-2"
                style={{ background: theme.cardBg, color: theme.heading, border: `1px solid ${theme.cardBorder}` }}
              >
                <Copy className="h-4 w-4" />
                {copied ? 'Copied' : 'Copy'}
              </button>
              {profile?.portfolio_published&&!statusUnknown&&<a href={shareableLink} target="_blank" rel="noopener noreferrer" className="reference-primary inline-flex items-center justify-center gap-2 px-4 py-2">
                Open public portfolio <ExternalLink className="h-4 w-4" />
              </a>}
            </div>
            {!profile?.portfolio_published && <p className="mt-2 text-sm" style={{ color: theme.muted }}>This link becomes available after publishing.</p>}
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
                    disabled={savingTheme||publicationBusy}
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

        </div>
      </div>
    </div>
  );
}
