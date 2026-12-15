import { EvidenceShowcase } from '../components/EvidenceShowcase';
import type { ShowcaseClaim } from '@hailmary/types/src/evidenceShowcase';
import { requestAuth } from '../auth/authFlow';
import { useState, useEffect, useMemo, lazy, Suspense } from 'react';
import { AlertCircle } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../auth/useAuth';
import { fetchProfile } from '../lib/profile';
import type { UserProfile } from '../types/profile';
import type { HailMaryProject } from '../types/project';
import type { HailMaryEducation, HailMaryExperience } from '../types/resume';

const ResumeRenderer=lazy(()=>import('../components/pdf-engine/ResumeRenderer').then(m=>({default:m.ResumeRenderer})));
import type { HailMaryResumeData } from '../components/pdf-engine/types';
import { ResumeControlPanel } from '../components/ResumeControlPanel';
import { useAppTheme } from '../lib/ThemeProvider';
import { CandidateResume } from '../components/CandidateResume';

function toBullets(rawNotes?: string | null) {
  return rawNotes ? [rawNotes] : [];
}

function mapToResumeData(
  profile: Partial<UserProfile>,
  education: HailMaryEducation[],
  experience: HailMaryExperience[],
  projects: HailMaryProject[],
  fallbackEmail?: string | null
): HailMaryResumeData {
  return {
    identity: {
      fullName: profile.name || profile.username || 'Unknown Developer',
      email: fallbackEmail || '',
      githubUrl: profile.github_url || '',
      linkedinUrl: profile.linkedin_url || '',
      websiteUrl: profile.website_url || '',
    },
    education: education.map((edu) => ({
      institution: edu.institution,
      degree: edu.degree,
      cgpa: edu.cgpa || '',
      startDate: edu.start_year || '',
      endDate: edu.end_year || 'Present',
    })),
    experience: experience.map((exp) => ({
      company: exp.company,
      role: exp.role,
      startDate: exp.start_year || '',
      endDate: exp.end_year || 'Present',
      bullets: toBullets(exp.raw_notes),
    })),
    projects: projects
      .filter((proj) => proj.sync_to_resume)
      .map((proj) => ({
        title: proj.title,
        techStack: proj.tech_stack || [],
        githubUrl: proj.github_url || '',
        liveUrl: proj.live_url || '',
        bullets: toBullets(proj.raw_notes),
      })),
  };
}

export default function ResumeBuilder() {
  const { theme } = useAppTheme();
  const { user, isLoggedIn, loading: authLoading } = useAuth();

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resumeState, setResumeState] = useState<HailMaryResumeData | null>(null);

  const [evidence,setEvidence]=useState<ShowcaseClaim[]>([]);
  const [profile, setProfile] = useState<Partial<UserProfile>>({});
  const [education, setEducation] = useState<HailMaryEducation[]>([]);
  const [experience, setExperience] = useState<HailMaryExperience[]>([]);
  const [projects, setProjects] = useState<HailMaryProject[]>([]);

  useEffect(() => {
    // Don't run until auth has finished initializing
    if (authLoading) return;

    if (!isLoggedIn || !user) {
      setIsLoading(false);
      return;
    }

    async function fetchLiveResumeData() {
      setIsLoading(true);
      setError(null);

      try {
        const [profData, liveEducation, liveExperience, liveProjects] = await Promise.all([
          fetchProfile(),
          api.get<HailMaryEducation[]>('/api/education'),
          api.get<HailMaryExperience[]>('/api/experience'),
          api.get<HailMaryProject[]>('/api/projects'),
        ]);

        const liveProfile = profData || { user_id: user!.id };

        setProfile(liveProfile);
        setEducation(liveEducation);
        setExperience(liveExperience);
        setProjects(liveProjects);
        setResumeState(mapToResumeData(liveProfile, liveEducation, liveExperience, liveProjects, user!.email));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load resume data');
      } finally {
        setIsLoading(false);
      }
    }

    fetchLiveResumeData();
  }, [user, isLoggedIn, authLoading]);

  useEffect(() => {
    if (!isLoggedIn || !user || isLoading) return;
    setResumeState(mapToResumeData(profile, education, experience, projects, user.email));
  }, [education, experience, isLoading, isLoggedIn, profile, projects, user]);

  const pdfData=useMemo(()=>resumeState?{...resumeState,evidence}:null,[resumeState,evidence]);

  if (!isLoggedIn) {
    return (
      <div className="min-h-full flex flex-col items-center justify-center text-center px-4" style={{ background: theme.bgBase }}>
        <h1 className="text-2xl font-bold mb-3" style={{ color: theme.heading }}>Resume Builder</h1>
        <p className="text-sm font-mono mb-6 max-w-sm" style={{ color: theme.muted }}>
          Sign in to create and edit your resume.
        </p>
        <button
          onClick={() => requestAuth()}
          className="reference-primary px-6 py-3 text-sm font-bold"
        >
          Sign in →
        </button>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-full gap-3 text-center" style={{ background: theme.bgBase }}>
        <AlertCircle className="h-8 w-8 text-red-400" />
        <p className="text-sm font-mono text-red-400">{error}</p>
        <button onClick={() => window.location.reload()} className="text-xs underline" style={{ color: theme.muted }}>
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="resume-builder-shell" style={{ background: theme.bgBase }}>
      <div className="resume-builder-panel w-full md:w-1/2 lg:w-[45%] xl:w-[40%]" style={{ borderColor: theme.cardBorder }}>
        {isLoading ? (
          <div className="flex flex-col items-center justify-center h-full gap-3">
            <div className="h-8 w-8 border-2 border-t-transparent rounded-full animate-spin" style={{ borderColor: theme.accentText, borderTopColor: 'transparent' }} />
            <p className="text-xs font-mono animate-pulse" style={{ color: theme.muted }}>Loading profile data…</p>
          </div>
        ) : (
          <><ResumeControlPanel
            profile={profile}
            setProfile={setProfile}
            education={education}
            setEducation={setEducation}
            experience={experience}
            setExperience={setExperience}
            projects={projects}
            setProjects={setProjects}
          /><div className="resume-extra-tools"><details className="learner-detail"><summary>Reviewed learning evidence</summary><EvidenceShowcase key={user?.id} target="resume" onChange={setEvidence}/></details><CandidateResume key={user?.id}/></div></>
        )}
      </div>

      <div className="resume-builder-preview w-full md:w-1/2 lg:w-[55%] xl:w-[60%]" style={{ background: 'var(--surface2)' }}>
        <div className="absolute top-4 right-6 z-10">
          <div className="backdrop-blur rounded-lg px-3 py-1.5 text-xs font-mono border" style={{ background: theme.headerBg, borderColor: theme.cardBorder, color: theme.muted }}>
            Live Preview
          </div>
        </div>
        <div className="flex-1 bg-white rounded-lg overflow-hidden">
          {isLoading || !pdfData ? (
            <div className="flex h-full items-center justify-center text-slate-500 animate-pulse">
              Fetching live profile data...
            </div>
          ) : (
            <Suspense fallback={<div role="status" className="flex h-full items-center justify-center" style={{color:theme.muted}}>Preparing PDF renderer…</div>}><ResumeRenderer data={pdfData} /></Suspense>
          )}
        </div>
      </div>
    </div>
  );
}
