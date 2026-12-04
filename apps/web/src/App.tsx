import { useState, useEffect, useMemo, useCallback, lazy, Suspense } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { requestAuth } from './auth/authFlow';
import { filterResources, featuredResource, type DiscoveryFilters } from './lib/discovery';
import { ResourceMetadata } from './components/ResourceMetadata';
import { trackingDestination } from './lib/resourceAccess';
import { ResourceActions } from './components/ResourceAccess';
import { motion, AnimatePresence } from 'motion/react';
import { FilterBar } from './components/FilterBar';
import { IntelCard } from './components/IntelCard';
import { SkeletonCard } from './components/SkeletonCard';
import { NextAction } from './components/NextAction';
import { OnboardingCard } from './components/OnboardingCard';
import SessionManager from './components/SessionManager';
import { KineticHeading } from './components/ui/KineticHeading';
import { RequestState } from './components/ui/RequestState';
import { ApiErrorMessage } from './components/ui/ApiErrorMessage';
import { StatusMessage } from './components/ui/StatusMessage';

import { useBoundStore } from './store/useBoundStore';
import { useProgress } from './hooks/useProgress';
import { useAuth } from './auth/useAuth';

import { useAuthStore } from './auth/authStore';
import type { Intel } from '@hailmary/types';
import { staggerContainer, staggerItem, fadeUp } from './lib/motion';
import { useAppTheme } from './lib/ThemeProvider';

const ProfilePage = lazy(() => import('./pages/ProfilePage'));

export default function App() {
  const { theme } = useAppTheme();
  const [params, setParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState(() => params.get('q') || '');
  const [selectedType, setSelectedType] = useState<string | null>(() => params.get('type'));
  const [selectedDepth, setSelectedDepth] = useState<string | null>(() => params.get('depth'));
  const [selectedDomain, setSelectedDomain] = useState<string | null>(() => params.get('domain'));
  const [selectedLanguage, setSelectedLanguage] = useState<string | null>(() => params.get('language'));
  const [selectedLevel, setSelectedLevel] = useState<string | null>(() => params.get('level'));
  const [showProfile, setShowProfile] = useState(false);
  const [activeResource, setActiveResource] = useState<Intel | null>(null);

  const initialized = useAuthStore(s => s.initialized);
  const { user } = useAuth();
  const isLoggedIn = !!user;

  const { intel, isLoading, error, fetchIntel } = useBoundStore();
  const { completed, loading: progressLoading, error: progressError, refresh: refreshProgress } = useProgress();

  useEffect(() => {
    fetchIntel();
  }, [fetchIntel]);

  const filters = useMemo<DiscoveryFilters>(() => ({ search: searchQuery, type: selectedType, depth: selectedDepth, domain: selectedDomain, language: selectedLanguage, level: selectedLevel }), [searchQuery, selectedType, selectedDepth, selectedDomain, selectedLanguage, selectedLevel]);
  const filteredIntel = useMemo(() => filterResources(intel,filters), [intel,filters]);
  const spotlight = useMemo(() => featuredResource(intel), [intel]);
  const featured = spotlight.resource;
  const changeFilter = (key: keyof DiscoveryFilters, value: string | null) => {
    if (key === 'search') setSearchQuery(value || '');
    else if (key === 'type') setSelectedType(value);
    else if (key === 'depth') setSelectedDepth(value);
    else if (key === 'domain') setSelectedDomain(value);
    else if (key === 'language') setSelectedLanguage(value);
    else setSelectedLevel(value);
  };
  const resetFilters = () => {
    setSearchQuery(''); setSelectedType(null); setSelectedDepth(null); setSelectedDomain(null); setSelectedLanguage(null); setSelectedLevel(null);
    const next = new URLSearchParams(params); for (const key of ['q','type','depth','domain','language','level']) next.delete(key); setParams(next,{ replace: true });
  };

  const trackResource = useCallback((resource: Intel) => {
    if (!initialized) return;
    if (user) setActiveResource(resource);
    else requestAuth('login', trackingDestination(resource.id, filters));
  }, [initialized, user, filters]);
  const requestedStudy = params.get('study');
  const requestedResource = requestedStudy ? intel.find(item => item.id === requestedStudy) : null;
  useEffect(() => {
    if (!user || !requestedResource || isLoading || error) return;
    setActiveResource(requestedResource);
    const next = new URLSearchParams(params); next.delete('study');
    setParams(next, { replace: true });
  }, [user, requestedResource, isLoading, error, params, setParams]);

  if (showProfile && isLoggedIn) {
    return (
      <Suspense fallback={null}>
        <ProfilePage onBack={() => setShowProfile(false)} />
      </Suspense>
    );
  }

  return (
    <div className="resource-home" style={{ color: theme.heading }}>


      <section className="resource-hero reference-shell">
        <div className="resource-hero-main">
          <div>
            <div className="reference-label">
              <span className="resource-red-dot" aria-hidden="true" />
              {isLoggedIn ? `WELCOME BACK / ${user?.email?.split('@')[0] ?? ''}` : 'FREE DEVELOPER RESOURCES / OPEN ACCESS'}
            </div>
            <KineticHeading before="Developer resources." accent="One place." />
          </div>
          <div className="resource-hero-bottom">
            <p>Courses, docs, YouTube tutorials, coding problems, and open source — curated for developers who want to learn deeply.</p>
            <a className="reference-primary resource-hero-cta" href={isLoggedIn ? "#my-learning" : "#resource-catalog"}>{isLoggedIn ? "Your learning" : "Browse the library"} →</a>
          </div>
        </div>
        <aside className="resource-feature-aside">
          <div className="resource-feature-heading">
            <span className="reference-label">[ RESOURCE CATALOG ]</span>
            <span className="reference-label">{isLoading ? 'LOADING' : `${intel.length} AVAILABLE`}</span>
          </div>
          <article className="resource-feature-card">
            <div className="resource-orbit-art" aria-hidden="true">
              <i /><i /><i />
            </div>
            <span className="resource-feature-meta reference-label">{featured?.type ?? 'HAILMARY LIBRARY'}</span>
            <h2>{featured?.title ?? 'Explore the library'}</h2>
            <p>{featured?.description ?? 'Browse learning resources and find your next topic to study.'}</p>
            <span className="resource-feature-foot reference-label">
              {featured ? 'OPEN ACCESS / OPTIONAL TRACKING' : 'BROWSE RESOURCES'}
            </span>
            <p className="text-xs">{spotlight.reason}</p>
            {featured && <ResourceMetadata resource={featured} />}
            {featured && <ResourceActions resource={featured} onTrack={() => trackResource(featured)} checkingAuth={!initialized} />}
          </article>
          <div className="resource-feature-footnote reference-label">
            <span>CURATED LEARNING</span><span>REAL RESOURCES</span>
          </div>
        </aside>
      </section>

      <section id="resource-catalog" className="resource-catalog reference-shell">
        <div className="resource-kpis">
          <div className="resource-kpi">
            <span className="reference-label">Resource library</span>
            <strong>{intel.length}{isLoading ? '…' : '+'}</strong>
            <span className="resource-kpi-note">Available to browse</span>
          </div>
          <div className="resource-kpi">
            <span className="reference-label">Access</span>
            <strong>100%</strong>
            <span className="resource-kpi-note">Free to browse</span>
          </div>
          <div className="resource-kpi">
            <span className="reference-label">Learning approach</span>
            <strong>Guided</strong>
            <span className="resource-kpi-note">Choose a manageable challenge; use feedback to decide what to try next.</span>
          </div>
          {isLoggedIn && (
            <div className="resource-kpi">
              <span className="reference-label">Missions done</span>
              <strong>{progressLoading ? '—' : progressError ? '!' : completed.size}</strong>
              <span className="resource-kpi-note">Saved completions</span>
            </div>
          )}
        </div>
        {isLoggedIn && progressError && (
          <StatusMessage
            tone="error"
            message="Progress could not be loaded."
            action={<button type="button" className="reference-outline" onClick={() => void refreshProgress()}>Retry</button>}
          />
        )}
        <OnboardingCard completedCount={completed.size} />
        {requestedStudy && !isLoading && !error && !requestedResource && <StatusMessage tone="warning" message="The selected resource is no longer available in the catalog. Choose another resource." action={<button type="button" className="reference-outline p-2" onClick={() => { const next = new URLSearchParams(params); next.delete('study'); setParams(next, { replace: true }); }}>Clear selection</button>} />}
        {requestedResource && !user && <StatusMessage message={`Selected for tracking: ${requestedResource.title}. You can open it freely; sign in only to track your study.`} action={<button type="button" disabled={!initialized} className="reference-outline p-2" onClick={() => trackResource(requestedResource)}>Sign in to track</button>} />}
        {isLoggedIn && <section id="my-learning" className="reference-panel p-5 mb-8" aria-labelledby="my-learning-title">
          <h2 id="my-learning-title" className="text-xl mb-2">Your learning</h2>
          <p className="text-sm mb-4">Use your saved path and study history to choose a next step. A saved completion does not by itself demonstrate correctness.</p>
          <nav aria-label="Personal learning" className="flex flex-wrap gap-4 mb-4"><Link className="reference-outline p-3" to="/path">Learning Path</Link><Link className="reference-outline p-3" to="/missions">Mission Log</Link></nav>
          <NextAction onStartResource={trackResource} />
        </section>}

        <header className="resource-section-head">
          <div>
            <span className="reference-label">[ RESOURCE CATALOG ]</span>
            <h2>Explore the library</h2>
          </div>
          <p>Filter by resource format or depth to find a useful next step.</p>
        </header>
        <FilterBar resources={intel} filters={filters} onChange={changeFilter} onReset={resetFilters} />
        {!isLoading && !error && <p role="status" aria-live="polite" className="text-sm py-4">{filteredIntel.length} matching {filteredIntel.length === 1 ? 'resource' : 'resources'} · {intel.length} total in catalog</p>}
      </section>

      <section className="resource-grid reference-shell" aria-label="Learning resources">
        <AnimatePresence mode="wait">
          {error ? (
            <motion.div
              key="error"
              className="resource-grid-state"
              variants={fadeUp} initial="initial" animate="animate"
            >
              <ApiErrorMessage error={error} onRetry={() => void fetchIntel()} />
            </motion.div>
          ) : isLoading ? (
            <motion.div
              key="loading"
              className="resource-grid-cells"
              variants={staggerContainer}
              initial="initial"
              animate="animate"
            >
              {Array.from({ length: 6 }).map((_, i) => (
                <motion.div key={i} variants={staggerItem}>
                  <SkeletonCard />
                </motion.div>
              ))}
            </motion.div>
          ) : filteredIntel.length === 0 ? (
            <motion.div
              key="empty"
              className="resource-grid-state"
              variants={fadeUp} initial="initial" animate="animate"
            >
              <RequestState empty emptyMessage="No resources match these filters. Try fewer filters or clear the search." />
              <button type="button" className="reference-outline p-3 mt-4" onClick={resetFilters}>Clear filters and search</button>
            </motion.div>
          ) : (
            <motion.div
              key="grid"
              className="resource-grid-cells"
              variants={staggerContainer}
              initial="initial"
              animate="animate"
            >
              {filteredIntel.map((item: Intel) => (
                <motion.div key={item.id} variants={staggerItem}>
                  <IntelCard
                    intel={item}
                    onStartSession={() => trackResource(item)}
                    checkingAuth={!initialized}
                  />
                </motion.div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      <AnimatePresence>
        {activeResource && (
          <SessionManager
            resource={activeResource}
            user={user}
            onClose={() => setActiveResource(null)}
            onVerified={refreshProgress}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
