import { useState, useEffect, useRef } from 'react';
import { X, Send, BrainCircuit, CheckCircle2, XCircle, AlertTriangle, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { api } from '../lib/api';
import type { Intel } from '@hailmary/types';
import { backdropVariants, modalVariants, modalTransition } from '../lib/motion';
import { useAppTheme } from '../lib/ThemeProvider';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';
import { StatusMessage } from './ui/StatusMessage';
import { useAuthStore } from '../auth/authStore';

interface ChallengeModalProps {
  intel: Intel;
  onClose: () => void;
  onSuccess: () => void;
  mode?: 'initial' | 'retest';
}

interface EvaluationResult {
  passed: boolean;
  feedback: string;
  verifiedBy?: 'ai' | 'fallback' | null;
  misconception?: string | null;
}

function ReflectionWorkspace({ intel, onClose, onSuccess, mode = 'initial' }: ChallengeModalProps) {
  const { theme } = useAppTheme();
  const isRetest = mode === 'retest';
  const [step, setStep] = useState<'loading_challenge' | 'answering' | 'evaluating' | 'result'>('loading_challenge');
  const [challenge, setChallenge] = useState<string>('');
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [attemptVersion, setAttemptVersion] = useState(0);
  const requestKey = useRef(crypto.randomUUID());
  const submittedResponse = useRef<string | null>(null);
  const [response, setResponse] = useState('');
  const [evaluation, setEvaluation] = useState<EvaluationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const modalRef = useModalFocusTrap<HTMLDivElement>();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    let isMounted = true;

    const fetchChallenge = async () => {
      try {
        const question = await api.post<{ attemptId: string; challenge: string; result: EvaluationResult | null; submittedResponse?: string | null }>('/api/ai/challenge', {
          intelId: intel.id,
          request_id: requestKey.current,
        });
        if (isMounted) {
          setChallenge(question.challenge);
          setAttemptId(question.attemptId);
          submittedResponse.current = question.submittedResponse ?? null;
          if (question.submittedResponse) setResponse(question.submittedResponse);
          setEvaluation(question.result);
          setStep(question.result ? 'result' : 'answering');
        }
      } catch (err) {
        if (isMounted) {
          setError(err instanceof Error ? err.message : 'Failed to generate challenge.');
          setStep('answering');
        }
      }
    };

    fetchChallenge();
    return () => { isMounted = false; };
  }, [intel, attemptVersion]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!response.trim() || !attemptId) return;

    setStep('evaluating');
    setError(null);
    submittedResponse.current ??= response.trim();

    try {
      const result = await api.post<EvaluationResult>('/api/ai/evaluate', {
        attempt_id: attemptId,
        response: submittedResponse.current,
      });

      setEvaluation(result);
      setStep('result');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Evaluation failed.');
      setStep('answering');
    }
  };

  return (
    <motion.div
      className="reference-modal-backdrop reference-motion-managed"
      variants={backdropVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      transition={{ duration: .4 }}
    >
      <motion.div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="challenge-modal-title"
        tabIndex={-1}
        className="reference-modal-drawer reference-motion-managed"
        style={{ background: theme.bgPanel, borderColor: theme.cardBorder, boxShadow: theme.shadowPanel }}
        variants={modalVariants}
        initial="initial"
        animate="animate"
        exit="exit"
        transition={modalTransition}
      >
        <div className="flex items-center justify-between p-5 border-b" style={{ borderColor: theme.cardBorder, background: theme.bgBase }}>
          <div className="flex items-center gap-3">
            <BrainCircuit className="w-5 h-5" style={{ color: theme.accentText }} />
            <div>
              <h3 id="challenge-modal-title" className="font-bold tracking-tight" style={{ color: theme.heading }}>
                {isRetest ? 'Re-verify Understanding' : 'Feynman Checkpoint'}
              </h3>
              <p className="text-xs font-mono" style={{ color: theme.muted }}>
                {isRetest ? `${intel.title} — due for a refresher` : 'Verify your understanding'}
              </p>
            </div>
          </div>
          <button onClick={onClose} aria-label="Close modal" className="transition-colors p-1" style={{ color: theme.muted }}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            className="p-6"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
          >
          {step === 'loading_challenge' && (
            <div role="status" className="flex flex-col items-center justify-center py-12" style={{ color: theme.accentText }}>
              <Loader2 className="w-8 h-8 animate-spin mb-4" />
              <span className="font-mono text-sm animate-pulse">Analyzing material & generating challenge...</span>
            </div>
          )}

          {(step === 'answering' || step === 'evaluating') && (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              {error && <StatusMessage tone="error" message={error} />}
              <div className="reference-panel p-5">
                <h4 className="font-mono text-sm mb-2 uppercase tracking-wide" style={{ color: theme.accentText }}>The Challenge</h4>
                <p style={{ color: theme.heading }} className="leading-relaxed">{challenge || 'Explain the core concept of this material.'}</p>
              </div>

              <label htmlFor="challenge-response" className="reference-label">[ YOUR EXPLANATION ]</label>
              <textarea
                id="challenge-response"
                value={response}
                onChange={(e) => setResponse(e.target.value)}
                disabled={step === 'evaluating' || submittedResponse.current !== null}
                placeholder="Explain it simply, as if teaching a beginner..."
                maxLength={2000}
                className="reference-input w-full h-40 p-4 text-sm resize-none font-mono"
                style={{ background: theme.inputBg, border: `1px solid ${theme.inputBorder}`, color: theme.heading }}
              />

              <button
                type="submit"
                disabled={!response.trim() || !attemptId || step === 'evaluating'}
                className="reference-primary flex items-center justify-center gap-2 w-full font-bold py-3 disabled:opacity-50"
              >
                {step === 'evaluating' ? (
                  <><Loader2 className="w-5 h-5 animate-spin" /> Evaluating Response...</>
                ) : (
                  <><Send className="w-5 h-5" /> Submit Explanation</>
                )}
              </button>
            </form>
          )}

          {step === 'result' && evaluation && (() => {
            const unverified = evaluation.verifiedBy !== 'ai';

            return (
              <div className="flex flex-col items-center text-center py-8">
                {unverified ? (
                  <AlertTriangle className="w-16 h-16 mb-4" style={{ color: 'var(--warning)' }} />
                ) : !evaluation.passed ? (
                  <XCircle className="w-16 h-16 mb-4" style={{ color: 'var(--red)' }} />
                ) : (
                  <CheckCircle2 className="w-16 h-16 mb-4" style={{ color: 'var(--green)' }} />
                )}

                <h3 className="text-xl font-bold mb-2" style={{ color: theme.heading }}>
                  {unverified ? 'Not assessed' : evaluation.passed ? 'AI feedback: explanation accepted' : 'AI feedback: revisit the concept'}
                </h3>

                {!evaluation.passed && evaluation.misconception && (
                  <span
                    className="mb-3 inline-block border px-3 py-1 text-xs font-mono"
                    style={{ borderColor: 'var(--red)', color: 'var(--red)' }}
                  >
                    {evaluation.misconception}
                  </span>
                )}

                <p className="mb-8 max-w-md leading-relaxed" style={{ color: theme.muted }}>
                  {evaluation.feedback}
                </p>

                <div className="flex gap-4 w-full">
                  {!evaluation.passed && (
                    <button
                      onClick={() => {
                        requestKey.current = crypto.randomUUID(); submittedResponse.current = null; setAttemptId(null); setResponse(''); setEvaluation(null);
                        setStep('loading_challenge'); setAttemptVersion(value => value + 1);
                      }}
                      className="reference-outline flex-1 py-3 px-4 font-bold"
                      style={{ borderColor: theme.cardBorder, color: theme.heading }}
                    >
                      Try Again
                    </button>
                  )}
                  <button
                    onClick={() => {
                      if (evaluation.passed) onSuccess();
                      onClose();
                    }}
                    className={`${evaluation.passed ? 'reference-primary' : 'reference-outline'} flex-1 py-3 px-4 font-bold`}
                  >
                    {evaluation.passed ? 'Continue' : 'Skip & Close'}
                  </button>
                </div>
              </div>
            );
          })()}
          </motion.div>
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}

export function ChallengeModal(props: ChallengeModalProps) {
  const owner = useAuthStore(state => state.user?.id);
  return <ReflectionWorkspace key={`${owner ?? 'guest'}:${props.intel.id}`} {...props} />;
}
