import { lazy, Suspense, useEffect } from 'react';
import { Routes, Route, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { AppLayout } from './navigation/AppLayout';
import { useAuthStore } from './auth/authStore';
import { AuthGate } from './components/ui/AuthGate';
import { RequestState } from './components/ui/RequestState';
import { RouteMetadata } from './components/PageMetadata';
import NotFoundPage from './pages/NotFoundPage';
import { portfolioHandle } from '@hailmary/types/pageCatalog.cjs';
import { StatusMessage } from './components/ui/StatusMessage';
import { useAuth } from './auth/useAuth';
import App from './App';
import { useAppTheme } from './lib/ThemeProvider';
import './AppRouter.css';

const ResourceReportPage = lazy(() => import('./pages/ResourceReportPage'));
const AuthFlowPage = lazy(() => import('./pages/AuthFlowPage'));
const PolicyPage = lazy(() => import('./pages/PolicyPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const MissionLog = lazy(() => import('./pages/MissionLog'));
const PathPage = lazy(() => import('./pages/PathPage'));
const AssessmentEngine = lazy(() => import('./components/AssessmentEngine').then(m => ({ default: m.AssessmentEngine })));
const TutorialsAndLabs = lazy(() => import('./pages/TutorialsAndLabs'));
const ContributeResource = lazy(() => import('./components/ContributeResource'));
const IncubatorPage = lazy(() => import('./pages/IncubatorPage'));
const PortfolioPage = lazy(() => import('./pages/PortfolioPage'));
const PublicProfileView = lazy(() => import('./pages/PublicProfileView'));
const ResumeBuilder = lazy(() => import('./pages/ResumeBuilder'));
const LearningStudio = lazy(() => import('./pages/LegacyLearningArchive'));
const ProgrammeStudio = lazy(() => import('./pages/ProgrammeStudio'));
const CourseBuilder = lazy(() => import('./pages/CourseBuilder'));
const LearningPlanner = lazy(() => import('./pages/LearningPlanner'));
const LearningConnections = lazy(() => import('./pages/LearningConnections'));
const EngineeringCareer = lazy(() => import('./pages/EngineeringCareer'));
const Specializations = lazy(() => import('./pages/Specializations'));
const LearningCommunity = lazy(() => import('./pages/LearningCommunity'));
const LearningPilot = lazy(() => import('./pages/LearningPilot'));
const LearningReview = lazy(() => import('./pages/LearningReview'));

function RouteFallback() {
  const { theme } = useAppTheme();
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-transparent" style={{ borderTopColor: theme.accentText, borderRightColor: theme.accentText }} />
    </div>
  );
}

/** Applies the reference entrance animation whenever a route mounts. */
function PageWrapper({ children }: { children: React.ReactNode }) {
  return <div className="route-page">{children}</div>;
}
function PortfolioRoute() {
  const { pathname } = useLocation();
  return portfolioHandle(pathname) ? <PublicProfileView /> : <AppLayout><NotFoundPage /></AppLayout>;
}

function RequireAuth({ children, title }: { children: React.ReactNode; title: string }) {
  const { isLoggedIn } = useAuth();
  const initialized = useAuthStore(state => state.initialized);
  if (!initialized) return <RequestState loading />;
  return isLoggedIn ? <>{children}</> : <AuthGate title={title} description="Sign in to save your progress and use this module. You can create an account from the sign-in dialog." />;
}

function DashboardLayout() {
  return (
    <AppLayout>
      <Outlet />
    </AppLayout>
  );
}

export function AppRouter() {
  const { passwordRecoveryPending } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const initialize = useAuthStore(state => state.initialize);
  const initializationError = useAuthStore(state => state.initializationError);
  useEffect(() => { void initialize(); }, [initialize]);
  useEffect(() => { if (passwordRecoveryPending) navigate('/auth/recovery', { replace: true }); }, [passwordRecoveryPending, navigate]);

  return (
    <MotionConfig reducedMotion="user">
      <RouteMetadata />
      {initializationError && <StatusMessage tone="error" message={initializationError} action={<button type="button" className="reference-outline p-2" onClick={() => void initialize()}>Retry sign-in check</button>} />}

      <Suspense fallback={<RouteFallback />}>
        <Routes location={location} key={location.pathname}>

          <Route element={<DashboardLayout />}>
            <Route path="/learn" element={<PageWrapper><ProgrammeStudio /></PageWrapper>} />
            <Route path="/learn/build" element={<PageWrapper><CourseBuilder /></PageWrapper>} />
            <Route path="/learn/planner" element={<PageWrapper><LearningPlanner /></PageWrapper>} />
            <Route path="/learn/connections" element={<PageWrapper><LearningConnections /></PageWrapper>} /><Route path="/learn/pilot" element={<PageWrapper><LearningPilot /></PageWrapper>} />
            <Route path="/learn/career" element={<PageWrapper><EngineeringCareer /></PageWrapper>} />
            <Route path="/learn/specializations" element={<PageWrapper><Specializations /></PageWrapper>} />
            <Route path="/learn/community" element={<PageWrapper><LearningCommunity /></PageWrapper>} />
            <Route path="/learn/review" element={<PageWrapper><LearningReview /></PageWrapper>} />
            <Route path="/learn/sql-legacy" element={<PageWrapper><LearningStudio /></PageWrapper>} />
            <Route path="/learn/enrollments/:enrollmentId" element={<PageWrapper><ProgrammeStudio /></PageWrapper>} />
            <Route path="/learn/enrollments/:enrollmentId/lessons/:lessonId" element={<PageWrapper><ProgrammeStudio /></PageWrapper>} />
            <Route path="/learn/enrollments/:enrollmentId/lessons/:lessonId/tasks/:taskId" element={<PageWrapper><ProgrammeStudio /></PageWrapper>} />
            {/* ── Dashboard (existing App component) ─────────────── */}
            <Route path="/" element={<PageWrapper><App /></PageWrapper>} />

            {/* ── Profile ────────────────────────────────────────── */}
            <Route
              path="/profile"
              element={<PageWrapper><ProfilePage onBack={() => window.history.back()} /></PageWrapper>}
            />

            <Route
              path="/missions"
              element={
                <PageWrapper>
                  <RequireAuth title="Mission Log">
                    <MissionLog />
                  </RequireAuth>
                </PageWrapper>
              }
            />

            <Route
              path="/path"
              element={
                <PageWrapper>
                  <RequireAuth title="Learning Path">
                    <PathPage />
                  </RequireAuth>
                </PageWrapper>
              }
            />

            {/* ── Dedicated password-reset landing route ──────────── */}
            <Route
              path="/update-password"
              element={<AuthFlowPage kind="recovery" />}
            />

            {/* ── Build section ──────────────────────────────────── */}
            <Route path="/incubator" element={<PageWrapper><IncubatorPage /></PageWrapper>} />
            <Route path="/dashboard/portfolio" element={<PageWrapper><PortfolioPage /></PageWrapper>} />
            <Route path="/portfolio" element={<PageWrapper><PortfolioPage /></PageWrapper>} />
            <Route path="/resume" element={<PageWrapper><ResumeBuilder /></PageWrapper>} />

            {/* ── Practice section ───────────────────────────────── */}
            <Route
              path="/mock-tests"
              element={
                <PageWrapper>
                  <RequireAuth title="Mock Tests">
                    <div className="-mx-4 sm:-mx-6 lg:-mx-8 -my-6 md:-my-8">
                      <AssessmentEngine variant="mock" />
                    </div>
                  </RequireAuth>
                </PageWrapper>
              }
            />
            <Route
              path="/aptitude"
              element={
                <PageWrapper>
                  <RequireAuth title="Competitive Aptitude">
                    <div className="-mx-4 sm:-mx-6 lg:-mx-8 -my-6 md:-my-8">
                      <AssessmentEngine variant="codevita" />
                    </div>
                  </RequireAuth>
                </PageWrapper>
              }
            />

            {/* ── Learn section ──────────────────────────────────── */}
            <Route
              path="/tutorials"
              element={<PageWrapper><TutorialsAndLabs /></PageWrapper>}
            />
            <Route path="/auth/sign-in" element={<AuthFlowPage kind="login" />} />
            <Route path="/auth/callback" element={<AuthFlowPage kind="callback" />} />
            <Route path="/auth/recovery" element={<AuthFlowPage kind="recovery" />} />
            <Route path="/legal/terms" element={<PageWrapper><PolicyPage kind="terms" /></PageWrapper>} />
            <Route path="/legal/privacy" element={<PageWrapper><PolicyPage kind="privacy" /></PageWrapper>} />
            <Route path="/resources/report" element={<ResourceReportPage />} />
            <Route path="/contribute" element={<PageWrapper><ContributeResource /></PageWrapper>} />

          </Route>

          {/* ── Public Dynamic Route ────────────────────────────── */}
          <Route path="/u/:username" element={<PageWrapper><PortfolioRoute /></PageWrapper>} />
          <Route path="/:username" element={<PageWrapper><PortfolioRoute /></PageWrapper>} />

          {/* ── Global 404 fallback ─────────────────────────────── */}
          <Route path="*" element={<PageWrapper><AppLayout><NotFoundPage /></AppLayout></PageWrapper>} />
        </Routes>
      </Suspense>
    </MotionConfig>
  );
}

export default AppRouter;
