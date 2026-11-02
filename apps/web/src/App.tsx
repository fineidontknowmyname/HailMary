import { useState, useEffect, useMemo, lazy, Suspense } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { FilterBar } from './components/FilterBar';
import { IntelCard } from './components/IntelCard';
import { SkeletonCard } from './components/SkeletonCard';
import { SignInModal } from './components/SignInModal';
import { NextAction } from './components/NextAction';
import { OnboardingCard } from './components/OnboardingCard';
import SessionManager from './components/SessionManager';
import { KineticHeading } from './components/ui/KineticHeading';
import { StatusMessage } from './components/ui/StatusMessage';

import { useBoundStore } from './store/useBoundStore';
import { useProgress } from './hooks/useProgress';
import { useAuth } from './auth/useAuth';

import { useAuthStore } from './auth/authStore';
import type { Intel } from '@hailmary/types';
import { staggerContainer, staggerItem, fadeUp } from './lib/motion';
import { FONT_HEADING } from './lib/theme';
import { useAppTheme } from './lib/ThemeProvider';

const ProfilePage = lazy(() => import('./pages/ProfilePage'));

export default function App() {
  const { theme } = useAppTheme();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [selectedDepth, setSelectedDepth] = useState<string | null>(null);
  const [showSignIn, setShowSignIn] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [activeResource, setActiveResource] = useState<Intel | null>(null);

  const initialize = useAuthStore(s => s.initialize);
  const initialized = useAuthStore(s => s.initialized);
  const { user } = useAuth();
  const isLoggedIn = !!user;

  const { intel, isLoading, error, fetchIntel } = useBoundStore();
  const { completed, loading: progressLoading, error: progressError, refresh: refreshProgress } = useProgress();

  useEffect(() => {
    initialize();
    fetchIntel();
  }, [initialize, fetchIntel]);

  const filteredIntel = useMemo(() => {
    return intel.filter((item: Intel) => {
      const matchesSearch =
        searchQuery === '' ||
        item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.tags || []).some((tag: string) => tag.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesType = !selectedType || item.type === selectedType;
      const matchesDepth = !selectedDepth || item.depth === selectedDepth;

      return matchesSearch && matchesType && matchesDepth;
    });
  }, [intel, searchQuery, selectedType, selectedDepth]);

  if (!initialized) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: theme.bgBase }}>
        <div className="font-bold text-2xl animate-pulse" style={{ fontFamily: FONT_HEADING, color: theme.heading }}>
          Hail<span style={{ color: theme.accentText }}>Mary</span>
        </div>
      </div>
    );
  }

  if (showProfile && isLoggedIn) {
    return (
      <Suspense fallback={null}>
        <ProfilePage onBack={() => setShowProfile(false)} />
      </Suspense>
    );
  }

  return (
    <div className="resource-home" style={{ color: theme.heading }}>

      <SignInModal isOpen={showSignIn} onClose={() => setShowSignIn(false)} />

      <section className="resource-hero reference-shell">
        <div className="resource-hero-main">
          <div>
            <div className="reference-label">
              <span className="resource-red-dot" aria-hidden="true" />
              {isLoggedIn ? `WELCOME BACK / ${user?.email?.split('@')[0] ?? ''}` : 'FREE DEVELOPER RESOURCES / OPEN ACCESS'}
            </div>
            <KineticHeading before="Every free dev resource." accent="One place." />
          </div>
          <div className="resource-hero-bottom">
            <p>Courses, docs, YouTube tutorials, coding problems, and open source — curated for developers who want to learn deeply.</p>
            <div className="resource-search-block">
              <label className="reference-label" htmlFor="hero-resource-search">[ SEARCH THE LIBRARY ]</label>
              <input
                id="hero-resource-search"
                type="search"
                placeholder="Search by topic, language, or concept…"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="reference-input"
              />
            </div>
          </div>
        </div>
        <aside className="resource-feature-aside">
          <div className="resource-feature-heading">
            <span className="reference-label">[ RESOURCE CATALOG ]</span>
            <span className="reference-label">{isLoading ? 'LOADING' : `${intel.length} AVAILABLE`}</span>
          </div>
          <button
            type="button"
            className="resource-feature-card"
            onClick={() => intel[0] && setActiveResource(intel[0])}
            disabled={!intel[0]}
          >
            <div className="resource-orbit-art" aria-hidden="true">
              <i /><i /><i />
            </div>
            <span className="resource-feature-meta reference-label">{intel[0]?.type ?? 'HAILMARY LIBRARY'}</span>
            <h2>{intel[0]?.title ?? 'Explore the library'}</h2>
            <p>{intel[0]?.description ?? 'Browse learning resources and find your next topic to study.'}</p>
            <span className="resource-feature-foot reference-label">
              {intel[0] ? 'START STUDY SESSION ↗' : 'BROWSE RESOURCES'}
            </span>
          </button>
          <div className="resource-feature-footnote reference-label">
            <span>CURATED LEARNING</span><span>REAL RESOURCES</span>
          </div>
        </aside>
      </section>

      <section className="resource-catalog reference-shell">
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
            <span className="reference-label">Learning model</span>
            <strong>ZPD</strong>
            <span className="resource-kpi-note">Optimized</span>
          </div>
          {isLoggedIn && (
            <div className="resource-kpi">
              <span className="reference-label">Missions done</span>
              <strong>{progressLoading ? '—' : progressError ? '!' : completed.size}</strong>
              <span className="resource-kpi-note">Verified progress</span>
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
        {isLoggedIn && <OnboardingCard completedCount={completed.size} />}
        {isLoggedIn && <NextAction onStartResource={setActiveResource} />}

        <header className="resource-section-head">
          <div>
            <span className="reference-label">[ RESOURCE CATALOG ]</span>
            <h2>Explore the library</h2>
          </div>
          <p>Filter by resource format or depth to find a useful next step.</p>
        </header>
        <FilterBar
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          selectedType={selectedType}
          setSelectedType={setSelectedType}
          selectedDepth={selectedDepth}
          setSelectedDepth={setSelectedDepth}
        />
      </section>

      <section className="resource-grid reference-shell" aria-label="Learning resources">
        <AnimatePresence mode="wait">
          {error ? (
            <motion.div
              key="error"
              className="resource-grid-state"
              variants={fadeUp} initial="initial" animate="animate"
            >
              <StatusMessage
                tone="error"
                title="Resource catalog unavailable"
                message={error}
                action={<button type="button" className="reference-outline" onClick={() => void fetchIntel()}>Retry</button>}
              />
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
              <StatusMessage tone="info" message="No intel matches your current parameters." />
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
                    onStartSession={() => setActiveResource(item)}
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
