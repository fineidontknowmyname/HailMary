import React, { useEffect, useState, useRef } from 'react';
import { X, Send, Bot, Loader2 } from 'lucide-react';
import { motion } from 'motion/react';
import { api } from '../lib/api';
import type { Intel } from '@hailmary/types';
import { backdropVariants, modalVariants, modalTransition } from '../lib/motion';
import { useAppTheme } from '../lib/ThemeProvider';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';
import { ApiErrorMessage } from './ui/ApiErrorMessage';

interface DoubtSolverModalProps {
  intel: Intel;
  onClose: () => void;
}

export function DoubtSolverModal({ intel, onClose }: DoubtSolverModalProps) {
  const { theme } = useAppTheme();
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const requestRef = useRef<AbortController | null>(null);
  useEffect(() => () => requestRef.current?.abort(), []);
  const modalRef = useModalFocusTrap<HTMLDivElement>();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!question.trim() || isLoading) return;
    const controller = new AbortController();
    requestRef.current = controller;

    setIsLoading(true);
    setError(null);
    setAnswer(null);

    try {
      const response = await api.post<string>('/api/ai/doubt', {
        intelId: intel.id,
        question: question.trim(),
        context: {
          title: intel.title,
          description: intel.description,
          tags: intel.tags
        }
      }, { signal: controller.signal });

      if (!controller.signal.aborted) setAnswer(response);
    } catch (err) {
      if (!controller.signal.aborted) setError(err);
    } finally {
      if (!controller.signal.aborted) setIsLoading(false);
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
        aria-labelledby="doubt-modal-title"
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
            <Bot className="w-5 h-5" style={{ color: theme.accentText }} />
            <div>
              <h3 id="doubt-modal-title" className="font-bold tracking-tight" style={{ color: theme.heading }}>AI Doubt Solver</h3>
              <p className="text-xs font-mono truncate max-w-md" style={{ color: theme.muted }}>
                Context: {intel.title}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="transition-colors p-1"
            style={{ color: theme.muted }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-grow custom-scrollbar" style={{ background: theme.bgBase }}>
          {!answer && !isLoading && !error && (
            <div className="text-center py-12 font-mono text-sm" style={{ color: theme.muted }}>
              <Bot className="w-12 h-12 mx-auto mb-4 opacity-20" />
              What concept from this material is unclear?
            </div>
          )}

          {isLoading && (
            <div role="status" className="flex flex-col items-center justify-center py-12" style={{ color: theme.accentText }}>
              <Loader2 className="w-8 h-8 animate-spin mb-4" />
              <span className="font-mono text-xs animate-pulse">Analyzing context & generating response...</span>
            </div>
          )}

          {error != null && (
            <ApiErrorMessage error={error} />
          )}

          {answer && (
            <div className="reference-panel p-5">
              <p className="text-sm leading-relaxed whitespace-pre-wrap" style={{ color: theme.body }}>
                {answer}
              </p>
            </div>
          )}
        </div>

        <div className="p-4 border-t" style={{ borderColor: theme.cardBorder, background: theme.bgBase }}>
          <form onSubmit={handleSubmit} className="relative">
            <label htmlFor="doubt-question" className="reference-label">[ YOUR QUESTION ]</label>
            <input
              id="doubt-question"
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask a specific question..."
              maxLength={1000}
              disabled={isLoading}
              className="reference-input w-full pl-4 pr-12 py-3 text-sm disabled:opacity-50 font-mono"
              style={{ background: theme.inputBg, border: `1px solid ${theme.inputBorder}`, color: theme.heading }}
            />
            <button
              type="submit"
              disabled={!question.trim() || isLoading}
              aria-label={isLoading ? 'Submitting question' : 'Submit question'}
              className="icon-btn absolute right-2 top-1/2 -translate-y-1/2 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>

      </motion.div>
    </motion.div>
  );
}
