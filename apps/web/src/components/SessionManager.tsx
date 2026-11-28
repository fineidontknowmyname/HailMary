import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { backdropVariants, modalVariants, modalTransition } from '../lib/motion';
import { api } from '../lib/api';
import type { Intel } from '@hailmary/types';
import AITutorPanel from './AITutorPanel';
import { ChallengeModal } from './ChallengeModal';
import { useAppTheme } from '../lib/ThemeProvider';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';
import { StatusMessage } from './ui/StatusMessage';
import { sessionChanged, pendingStartKey, pausedSession, readPendingStart, writePendingStart, type StudySession, type SessionOutcome } from '../lib/studySessions';

interface SessionManagerProps {
  resource: Intel;
  onClose: () => void;
  user: { id: string } | null;
  onVerified?: () => void;
}

function SessionWorkspace({ resource, onClose, user, onVerified }: SessionManagerProps) {
  const { theme } = useAppTheme();
  const [step, setStep] = useState<'launch' | 'active' | 'reflect' | 'finished'>('launch');
  const [plannedMinutes, setPlannedMinutes] = useState(60);
  const [session, setSession] = useState<StudySession | null>(null);
  const [outcome, setOutcome] = useState<SessionOutcome | null>(null);
  const [reportedMinutes, setReportedMinutes] = useState('');
  const [recovering, setRecovering] = useState(true);
  const [recoveryVersion, setRecoveryVersion] = useState(0);
  const startRequest = useRef<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showAITutor, setShowAITutor] = useState(false);
  const [showCheckpoint, setShowCheckpoint] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [resourceLinkFallback, setResourceLinkFallback] = useState(false);
  const [resourceLinkReady, setResourceLinkReady] = useState(false);
  const resourceWindow = useRef<Window | null>(null);
  const modalRef = useModalFocusTrap<HTMLDivElement>();

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setRecovering(true);
    api.get<StudySession[]>('/api/sessions/active').then(sessions => {
      if (cancelled) return;
      const existing = sessions.find(item => item.resource_id === resource.id);
      if (existing) {
        setSession(existing);
        setPlannedMinutes(existing.planned_minutes);
        setStep('active');
      }
      setRecovering(false);
      setSessionError(!existing && sessions.length ? 'Review your saved session for the other resource before starting a new one.' : null);
    }).catch(error => {
      if (!cancelled) setSessionError(error instanceof Error ? error.message : 'Could not recover saved sessions. Retry before starting.');
    });
    return () => { cancelled = true; };
  }, [user, resource.id, recoveryVersion]);

  useEffect(() => {
    if (!session || session.status !== 'active' || pausedSession(session) || step === 'finished') return;
    let cancelled = false;
    let inFlight = false;
    const heartbeat = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const saved = await api.post<StudySession>('/api/sessions/heartbeat', { session_id: session.id });
        if (!cancelled) { setSession(saved); setSessionError(null); }
      } catch (error) {
        if (!cancelled) {
          try {
            const saved = await api.get<StudySession>(`/api/sessions/status/${session.id}`);
            if (!cancelled) {
              setSession(saved);
              if (saved.completion_result) { setOutcome(saved.completion_result); setStep('finished'); sessionChanged(); }
            }
          } catch { if (!cancelled) setSession(current => current ? { ...current, requires_resume: true } : current); }
          if (!cancelled) setSessionError(error instanceof Error ? error.message : 'Connection lost. Resume to continue tracking.');
        }
      } finally { inFlight = false; }
    };
    const timer = window.setInterval(heartbeat, 25000);
    window.addEventListener('focus', heartbeat);
    window.addEventListener('online', heartbeat);
    return () => { cancelled = true; window.clearInterval(timer); window.removeEventListener('focus', heartbeat); window.removeEventListener('online', heartbeat); };
  }, [session, step]);

  async function changeState(action: 'pause' | 'resume') {
    if (!session) return;
    setLoading(true);
    setSessionError(null);
    try {
      const saved = await api.post<StudySession>(`/api/sessions/${action}`, { session_id: session.id });
      setSession(saved);
      sessionChanged();
      return saved;
    } catch (error) {
      try {
        const saved = await api.get<StudySession>(`/api/sessions/status/${session.id}`);
        if (saved.completion_result) {
          setSession(saved); setOutcome(saved.completion_result); setStep('finished'); sessionChanged();
          return;
        }
      } catch { setRecoveryVersion(value => value + 1); }
      setSessionError(error instanceof Error ? error.message : 'Session could not be updated. Retry safely.');
    }
    finally { setLoading(false); }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && step !== 'active') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, step]);

  const handleStartSession = async () => {
    if (!user || recovering) return;
    setSessionError(null);
    setResourceLinkReady(false);
    let popup: Window | null = null;
    try {
      popup = window.open('', '_blank');
      if (popup) popup.opener = null;
    } catch {
      popup = null;
    }
    resourceWindow.current = popup;
    setResourceLinkFallback(!popup);
    setLoading(true);
    try {
      const storageKey = pendingStartKey(user.id, resource.id);
      if (!startRequest.current) {
        try {
          const pending = JSON.parse(readPendingStart(storageKey) || 'null');
          if (pending?.planned === plannedMinutes && typeof pending.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(pending.id)) startRequest.current = pending.id;
        } catch { startRequest.current = crypto.randomUUID(); }
        startRequest.current ??= crypto.randomUUID();
      }
      writePendingStart(storageKey, JSON.stringify({ id: startRequest.current, planned: plannedMinutes }));
      const data = await api.post<StudySession>('/api/sessions/start', {
        resource_id: resource.id,
        planned_minutes: plannedMinutes,
        request_id: startRequest.current,
      });
      setSession(data);
      setStep(data.completion_result ? 'finished' : 'active');
      setOutcome(data.completion_result);
      writePendingStart(storageKey, null);
      startRequest.current = null;
      sessionChanged();
      if (data.completion_result) { popup?.close(); return; }
      if (popup) {
        try {
          popup.location.href = resource.link;
        } catch {
          popup.close();
          resourceWindow.current = null;
          setResourceLinkFallback(true);
          setResourceLinkReady(true);
        }
      } else {
        setResourceLinkReady(true);
      }
    } catch (error) {
      console.error('Failed to start session', error);
      popup?.close();
      resourceWindow.current = null;
      setSessionError(error instanceof Error ? error.message : 'Could not start the study session.');
      setRecoveryVersion(value => value + 1);
    } finally {
      setLoading(false);
    }
  };

  const endSession = async (feeling: 'great' | 'neutral' | 'stuck') => {
    if (!session) throw new Error('Recover your saved session before ending it.');
    const data = await api.post<SessionOutcome>('/api/sessions/end', {
      session_id: session.id,
      resource_id: resource.id,
      ...(reportedMinutes !== '' ? { reported_minutes: Number(reportedMinutes) } : {}),
      feeling
    });
    setOutcome(data);
    setStep('finished');
    sessionChanged();
    return data;
  };

  const handleEndSession = async (feeling: 'great' | 'neutral' | 'stuck') => {
    setSessionError(null);
    setLoading(true);
    try {
      const data = await endSession(feeling);

      if (data.needsAITutor) {
        setShowAITutor(true);
        setStep('finished');
      } else {
        if (data.isMilestone) {
          alert(`Milestone Reached! You've completed ${data.totalSessions} sessions.`);
        }
        setStep('finished');
      }
    } catch (error) {
      console.error('Failed to end session', error);
      setSessionError(error instanceof Error ? error.message : 'Could not end the study session.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyUnderstanding = async () => {
    setSessionError(null);
    setLoading(true);
    try {
      await endSession('great');
      setShowCheckpoint(true);
    } catch (error) {
      console.error('Failed to end session', error);
      setSessionError(error instanceof Error ? error.message : 'Could not verify the study session.');
    } finally {
      setLoading(false);
    }
  };

  if (showCheckpoint) {
    return (
      <ChallengeModal
        intel={resource}
        mode="initial"
        onClose={onClose}
        onSuccess={() => onVerified?.()}
      />
    );
  }

  if (!user) {
    return (
      <motion.div
        className="reference-modal-backdrop"
        variants={backdropVariants}
        initial="initial"
        animate="animate"
        exit="exit"
        transition={{ duration: 0.18 }}
      >
        <motion.div
          ref={modalRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="session-auth-title"
          tabIndex={-1}
          className="reference-modal-drawer text-center"
          style={{ background: theme.bgPanel, borderColor: theme.cardBorder, boxShadow: theme.shadowPanel }}
          variants={modalVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={modalTransition}
        >
          <button onClick={onClose} aria-label="Close modal" className="icon-btn absolute top-4 right-4">✕</button>
          <h2 id="session-auth-title" className="text-xl font-bold mb-4" style={{ color: theme.heading }}>Authentication Required</h2>
          <p className="text-sm mb-6" style={{ color: theme.muted }}>Please sign in to track study sessions.</p>
          <button
            onClick={onClose}
            className="reference-primary w-full font-bold py-3"
          >
            Okay
          </button>
        </motion.div>
      </motion.div>
    );
  }

  return (
    <motion.div
      className="reference-modal-backdrop"
      variants={backdropVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      transition={{ duration: 0.18 }}
    >
      <motion.div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="session-modal-title"
        tabIndex={-1}
        className="reference-modal-drawer"
        style={{ background: theme.bgPanel, borderColor: theme.cardBorder, boxShadow: theme.shadowPanel }}
        variants={modalVariants}
        initial="initial"
        animate="animate"
        exit="exit"
        transition={modalTransition}
      >
        {sessionError && (
          <StatusMessage tone="error" message={sessionError} />
        )}
        {recovering && sessionError && <button type="button" className="reference-outline p-2" onClick={() => setRecoveryVersion(value => value + 1)}>Retry saved-session check</button>}
        {resourceLinkFallback && resourceLinkReady && (
          <StatusMessage
            tone="info"
            message="Your browser blocked the new tab. Open the resource to continue."
            action={<a className="reference-outline" href={resource.link} target="_blank" rel="noopener noreferrer">Open resource</a>}
          />
        )}
        {step !== 'active' && (
          <button onClick={onClose} aria-label="Close modal" className="icon-btn absolute top-4 right-4">
            ✕
          </button>
        )}

        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {step === 'launch' && (
              <div className="text-center">
                <h2 id="session-modal-title" className="text-2xl font-bold mb-2" style={{ color: theme.heading }}>Set your intent.</h2>
                <p className="text-sm mb-6" style={{ color: theme.muted }}>
                  How long are you committing to <strong style={{ color: theme.heading }}>{resource.title}</strong> right now?
                </p>

                <div className="grid grid-cols-3 gap-3 mb-6">
                  {[30, 60, 120].map((mins) => (
                    <motion.button
                      key={mins}
                      onClick={() => { setPlannedMinutes(mins); startRequest.current = null; }}
                      aria-pressed={plannedMinutes === mins}
                      className="reference-chip py-3 font-bold"
                      style={plannedMinutes === mins
                        ? { background: theme.accentSoftBg, borderColor: theme.accentText, color: theme.accentText }
                        : { background: theme.cardBg, borderColor: theme.cardBorder, color: theme.muted }}
                      whileTap={{ scale: 0.96 }}
                    >
                      {mins / 60 >= 1 ? `${mins / 60} hr` : `${mins} min`}
                    </motion.button>
                  ))}
                </div>

                <motion.button
                  onClick={handleStartSession}
                  disabled={loading || recovering}
                  className="reference-primary w-full font-bold py-3 disabled:opacity-60"
                  whileTap={{ scale: 0.98 }}
                >
                  {recovering ? 'Checking saved sessions...' : loading ? 'Launching...' : 'Launch Session'}
                </motion.button>
              </div>
            )}

            {step === 'active' && (
              <div className="text-center py-4">
                <div
                  className="w-16 h-16 border-4 border-t-transparent rounded-full animate-spin mx-auto mb-4"
                  style={{ borderColor: theme.accentText, borderTopColor: 'transparent' }}
                />
                <h2 id="session-modal-title" className="text-xl font-bold mb-2" style={{ color: theme.heading }}>{session && pausedSession(session) ? 'Session paused' : 'Session in progress'}</h2>
                <p className="text-sm mb-6" style={{ color: theme.muted }}>You are currently studying {resource.title}.</p>
                <p className="text-sm mb-4">Planned: {plannedMinutes} min. Saved tracked time: {Math.floor((session?.active_seconds ?? 0) / 60)} min.</p>
                <p className="text-sm mb-4">Tracked open-session time is not proof of attention. Pause for breaks. Disconnected gaps over 90 seconds are excluded and require Resume.</p>
                {session?.time_source === 'legacy_unverified' && <p className="text-sm mb-4">Recovered older session: earlier active study time is unknown. Only newly tracked intervals can receive credit.</p>}
                <a className="reference-outline block p-3 mb-3" href={resource.link} target="_blank" rel="noopener noreferrer">Open resource</a>
                <button type="button" disabled={loading} className="reference-outline w-full p-3 mb-3" onClick={() => changeState(session && pausedSession(session) ? 'resume' : 'pause')}>
                  {session && pausedSession(session) ? 'Resume tracking' : 'Pause tracking'}
                </button>
                <button
                  disabled={loading}
                  onClick={async () => { if (await changeState('pause')) setStep('reflect'); }}
                  className="reference-outline w-full font-bold py-3"
                >
                  I'm back. End Session.
                </button>
                <button type="button" disabled={loading} className="reference-outline w-full p-3 mt-3" onClick={async () => { if (await changeState('pause')) onClose(); }}>Pause and close for later</button>
                <button type="button" disabled={loading} className="reference-outline w-full p-3 mt-3" onClick={async () => {
                  if (!session) return;
                  setLoading(true);
                  try { setOutcome(await api.post<SessionOutcome>('/api/sessions/abandon', { session_id: session.id })); setStep('finished'); sessionChanged(); }
                  catch (error) { setSessionError(error instanceof Error ? error.message : 'Could not abandon this session.'); }
                  finally { setLoading(false); }
                }}>Discard session without credit</button>
              </div>
            )}

            {step === 'reflect' && (
              <div className="text-center">
                <h2 id="session-modal-title" className="text-2xl font-bold mb-2" style={{ color: theme.heading }}>Welcome back.</h2>
                <p className="text-sm mb-6" style={{ color: theme.muted }}>How did that session go?</p>
                <label className="block text-sm mb-4">Optional self-reported active minutes (separate from tracked time)
                  <input className="reference-input mt-2" type="number" min="0" max="1440" step="1" value={reportedMinutes} onChange={event => setReportedMinutes(event.target.value)} />
                </label>

                <div className="flex flex-col gap-3">
                  <motion.button
                    onClick={handleVerifyUnderstanding}
                    disabled={loading}
                    className="reference-panel p-4 text-left flex items-center gap-3 transition-colors disabled:opacity-60"
                    style={{ background: theme.accentSoftBg, borderColor: theme.accentBorderStrong }}
                    whileHover={{ x: 4 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <span className="text-2xl">🧠</span>
                    <div>
                      <div className="font-bold" style={{ color: theme.heading }}>I can explain this</div>
                      <div className="text-xs" style={{ color: theme.muted }}>Prove it with a Feynman checkpoint to complete the mission.</div>
                    </div>
                  </motion.button>

                  <motion.button
                    onClick={() => handleEndSession('great')}
                    disabled={loading}
                    className="reference-panel p-4 text-left flex items-center gap-3 transition-colors disabled:opacity-60"
                    style={{ background: theme.cardBg, borderColor: theme.cardBorder }}
                    whileHover={{ x: 4, borderColor: theme.accentBorderStrong }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <span className="text-2xl">📖</span>
                    <div>
                      <div className="font-bold" style={{ color: theme.heading }}>Learned a lot</div>
                      <div className="text-xs" style={{ color: theme.muted }}>Making progress — not ready to be tested yet.</div>
                    </div>
                  </motion.button>

                  <motion.button
                    onClick={() => handleEndSession('stuck')}
                    disabled={loading}
                    className="reference-panel p-4 text-left flex items-center gap-3 transition-colors disabled:opacity-60"
                    style={{ background: theme.cardBg, borderColor: theme.cardBorder }}
                    whileHover={{ x: 4, borderColor: 'var(--red)' }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <span className="text-2xl">🧱</span>
                    <div>
                      <div className="font-bold" style={{ color: theme.heading }}>I got stuck</div>
                      <div className="text-xs" style={{ color: theme.muted }}>Hit a wall. I need help.</div>
                    </div>
                  </motion.button>
                </div>
              </div>
            )}
            {step === 'finished' && (
              <div className="space-y-4 text-center">
                <h2 id="session-modal-title" className="text-xl font-bold">{outcome?.status === 'abandoned' ? 'Session discarded' : 'Session saved'}</h2>
                <p>Credited tracked time: {outcome?.actualMinutes ?? 0} min. Elapsed: {outcome?.elapsedMinutes ?? 0} min.</p>
                {outcome?.reportedMinutes != null && <p>Self-reported active time: {outcome.reportedMinutes} min.</p>}
                <p className="text-sm">Your planned duration was not used as completed time.</p>
                <button type="button" className="reference-primary p-3" onClick={onClose}>Done</button>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

      </motion.div>

      {showAITutor && (
        <AITutorPanel
          resource={resource}
          user={user}
          onClose={onClose}
        />
      )}
    </motion.div>
  );
}

export default function SessionManager(props: SessionManagerProps) {
  return <SessionWorkspace key={`${props.user?.id ?? 'guest'}:${props.resource.id}`} {...props} />;
}
