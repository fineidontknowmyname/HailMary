import { useCallback, useEffect, useRef, useState } from 'react';
import './AssessmentEngine.css';
import { useAssessmentStore } from '../store/useAssessmentStore';
import type { GradedAnswer, SectionBreakdown } from '../store/useAssessmentStore';
import { useAppTheme } from '../lib/ThemeProvider';
import { api } from '../lib/api';
import { weakAssessmentSections } from '../lib/assessmentEvidence';
import type { AssessmentAttempt, SectionRecommendation } from '@hailmary/types';
import { StatusMessage } from './ui/StatusMessage';
import { useAuthStore } from '../auth/authStore';
import { Link } from 'react-router-dom';

function attemptAge(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (Number.isNaN(days)) return '';
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export interface AssessmentEngineProps {
  variant: 'mock' | 'codevita';
}

function StartScreen({ variant }: { variant: 'mock' | 'codevita' }) {
  const { startAssessment, error, busy } = useAssessmentStore();
  const isMock = variant === 'mock';
  const [history, setHistory] = useState<AssessmentAttempt[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState(false);
  const historyActive = useRef(false);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError(false);
    try {
      const rows = await api.get<AssessmentAttempt[]>('/api/assessments');
      if (historyActive.current) setHistory(rows.filter((r) => r.variant === variant).slice(0, 3));
    } catch {
      if (historyActive.current) setHistoryError(true);
    } finally {
      if (historyActive.current) setHistoryLoading(false);
    }
  }, [variant]);

  useEffect(() => {
    historyActive.current = true;
    void loadHistory();
    return () => { historyActive.current = false; };
  }, [loadHistory]);

  return (
    <div className="assessment-start-screen">
      <div className="assessment-start-card">
        <div className="assessment-start-badge">
          {isMock ? 'Corporate Assessment Engine' : 'CodeVita Assessment Engine'}
        </div>
        <h1 className="assessment-start-title">
          {isMock ? (
            <>Corporate <span className="assessment-accent">Aptitude</span></>
          ) : (
            <>Competitive <span className="assessment-accent">Aptitude</span></>
          )}
        </h1>
        <p className="assessment-start-subtitle">
          {isMock ? '50 Questions / 30 Minutes' : '40 Questions / 45 Minutes'}
        </p>

        <div className="assessment-start-rules">
          {[
            ['🕐', 'Timed', 'The timer starts immediately. No pausing.'],
            ['📋', 'Curated', 'Carefully selected questions for your track.'],
            ['⚡', 'Auto-submit', 'When time runs out, your answers are submitted automatically.'],
            ['🔒', 'Resume', 'Refresh can resume the same attempt. The server timer continues.'],
          ].map(([icon, title, desc]) => (
            <div key={title} className="assessment-rule-item">
              <span className="assessment-rule-icon">{icon}</span>
              <div>
                <div className="assessment-rule-title">{title}</div>
                <div className="assessment-rule-desc">{desc}</div>
              </div>
            </div>
          ))}
        </div>

        {error && <StatusMessage tone="error" message={error} />}

        {historyLoading ? (
          <div className="assessment-start-history" role="status">Loading recent attempts…</div>
        ) : historyError ? (
          <StatusMessage
            tone="error"
            message="Recent assessment history could not be loaded."
            action={<button type="button" className="reference-outline" onClick={() => void loadHistory()}>Retry</button>}
          />
        ) : history.length > 0 ? (
          <div className="assessment-start-history">
            <div className="assessment-start-history-label">Recent attempts</div>
            {history.map((h) => {
              const pct = h.totalQuestions > 0 ? Math.round((h.score / h.totalQuestions) * 100) : 0;
              return (
                <div key={h.id} className="assessment-start-history-row">
                  <span className="assessment-start-history-score">{h.evidenceType === 'ungraded_expired' ? 'Not graded' : `${pct}%`}</span>
                  <span className="assessment-start-history-detail">
                    {h.evidenceType === 'ungraded_expired' ? `${h.totalQuestions} questions` : `${h.score}/${h.totalQuestions}`} · {h.evidenceType === 'server_graded' ? 'Server graded' : h.evidenceType === 'ungraded_expired' ? 'Expired; not graded' : 'Legacy; unverified'} · {attemptAge(h.createdAt)}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="assessment-start-history" role="status">
            <div className="assessment-start-history-label">Recent attempts</div>
            <p className="assessment-start-history-detail">No recent attempts.</p>
          </div>
        )}

        <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
          {isMock ? (
            <button
              className="assessment-btn-primary"
              disabled={busy}
              onClick={() => void startAssessment('mock')}
            >
              Start Mock (30m) →
            </button>
          ) : (
            <button
              className="assessment-btn-primary"
              disabled={busy}
              onClick={() => void startAssessment('codevita')}
            >
              Start CodeVita (45m) →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function QuizInterface() {
  const {
    assessmentType, questions, answers, currentQuestionIndex, timeLeftSeconds,
    selectAnswer, nextQuestion, prevQuestion, jumpToQuestion,
    skipQuestion, submitAssessment, busy, error,
  } = useAssessmentStore();

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const { tickTimer } = useAssessmentStore.getState();

  useEffect(() => {
    timerRef.current = setInterval(tickTimer, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [tickTimer]);

  const q = questions[currentQuestionIndex];
  if (!q) return null;

  const answered   = answers[currentQuestionIndex];
  const isUrgent   = timeLeftSeconds < 300;
  const isCritical = timeLeftSeconds < 60;

  const getQuestionStatus = (i: number) => {
    const a = answers[i];
    if (i === currentQuestionIndex) return 'current';
    if (a === null)                  return 'unanswered';
    if (a === -1)                    return 'skipped';
    return 'answered';
  };

  const answeredCount = answers.filter((a) => a !== null && a !== -1).length;
  const skippedCount  = answers.filter((a) => a === -1).length;

  return (
    <div className="assessment-quiz-layout">
      <header className="assessment-quiz-header">
        <div className="assessment-quiz-header-left">
          <span className="assessment-quiz-brand">Assessment Engine</span>
          <span className="assessment-quiz-company">{assessmentType === 'mock' ? 'Mock Assessment' : 'CodeVita Assessment'}</span>
        </div>

        <div className="assessment-quiz-progress-wrap">
          <div className="assessment-quiz-progress-bar">
            <div
              className="assessment-quiz-progress-fill"
              style={{ width: `${((currentQuestionIndex + 1) / questions.length) * 100}%` }}
            />
          </div>
          <span className="assessment-quiz-progress-label">
            {currentQuestionIndex + 1} / {questions.length}
          </span>
        </div>

        <div className={`assessment-timer ${isUrgent ? 'assessment-timer--urgent' : ''} ${isCritical ? 'assessment-timer--critical' : ''}`}>
          <span className="assessment-timer-icon">⏱</span>
          {formatTime(timeLeftSeconds)}
        </div>
      </header>

      <div className="assessment-quiz-body">
        <aside className="assessment-sidebar">
          <div className="assessment-sidebar-stats">
            <div className="assessment-stat">
              <span className="assessment-stat-val assessment-stat-val--answered">{answeredCount}</span>
              <span className="assessment-stat-label">Answered</span>
            </div>
            <div className="assessment-stat">
              <span className="assessment-stat-val assessment-stat-val--skipped">{skippedCount}</span>
              <span className="assessment-stat-label">Skipped</span>
            </div>
            <div className="assessment-stat">
              <span className="assessment-stat-val">{questions.length - answeredCount - skippedCount}</span>
              <span className="assessment-stat-label">Remaining</span>
            </div>
          </div>

          <div className="assessment-grid">
            {questions.map((_, i) => (
              <button
                key={i}
                className={`assessment-grid-cell assessment-grid-cell--${getQuestionStatus(i)}`}
                onClick={() => jumpToQuestion(i)}
                title={`Question ${i + 1}`}
              >
                {i + 1}
              </button>
            ))}
          </div>

          <div className="assessment-sidebar-legend">
            {[
              ['answered', 'Answered'],
              ['skipped', 'Skipped'],
              ['current', 'Current'],
              ['unanswered', 'Not visited'],
            ].map(([cls, label]) => (
              <div key={cls} className="assessment-legend-item">
                <span className={`assessment-legend-dot assessment-legend-dot--${cls}`} />
                <span>{label}</span>
              </div>
            ))}
          </div>

          <button
            className="assessment-btn-submit"
            disabled={busy}
            onClick={() => void submitAssessment()}
          >
            {busy ? 'Submitting...' : 'Submit Test'}
          </button>
        </aside>

        <main className="assessment-question-panel">
          {error && <StatusMessage tone="error" message={error} />}
          <div className="assessment-question-meta">
            <span className={`assessment-difficulty assessment-difficulty--${q.difficulty}`}>
              {q.difficulty}
            </span>
            <span className="assessment-section-tag">{q.section}</span>
            <span className="assessment-question-num">Q{currentQuestionIndex + 1}</span>
          </div>

          <h2 className="assessment-question-text">{q.question_text}</h2>

          {q.dataCtx && (
            <div 
              className="assessment-data-ctx" 
              style={{ marginBottom: '1.5rem', background: 'var(--surface2)', padding: '1rem', borderLeft: '3px solid var(--red)', fontSize: '0.85rem' }}
              dangerouslySetInnerHTML={{ __html: q.dataCtx }} 
            />
          )}

          <ul className="assessment-options-list">
            {q.options.map((option, idx) => (
              <li key={idx}>
                <button
                  className={`assessment-option ${answered === idx ? 'assessment-option--selected' : ''}`}
                  onClick={() => selectAnswer(currentQuestionIndex, idx)}
                >
                  <span className="assessment-option-label">
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span className="assessment-option-text">{option}</span>
                </button>
              </li>
            ))}
          </ul>

          <div className="assessment-question-nav">
            <button
              className="assessment-btn-secondary"
              onClick={prevQuestion}
              disabled={currentQuestionIndex === 0}
            >
              ← Prev
            </button>

            <button className="assessment-btn-ghost" onClick={skipQuestion}>
              Skip →
            </button>

            <button
              className="assessment-btn-secondary"
              onClick={nextQuestion}
              disabled={currentQuestionIndex === questions.length - 1}
            >
              Next →
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}

function ResultScreen() {
  const { result, assessmentType, resetAssessment } = useAssessmentStore();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [recommendations, setRecommendations] = useState<SectionRecommendation[]>([]);
  const [recommendationsLoading, setRecommendationsLoading] = useState(false);
  const [recommendationsError, setRecommendationsError] = useState(false);

  const weakSections = weakAssessmentSections(result?.evidenceType, result?.sectionBreakdowns ?? []);
  const weakKey = weakSections.join(',');

  const loadRecommendations = useCallback(async () => {
    if (!weakKey) {
      setRecommendations([]);
      setRecommendationsError(false);
      setRecommendationsLoading(false);
      return;
    }
    setRecommendationsLoading(true);
    setRecommendationsError(false);
    try {
      setRecommendations(await api.post<SectionRecommendation[]>('/api/recommendations/sections', { sections: weakKey.split(',') }));
    } catch {
      setRecommendationsError(true);
    } finally {
      setRecommendationsLoading(false);
    }
  }, [weakKey]);

  useEffect(() => {
    void loadRecommendations();
  }, [loadRecommendations]);

  if (!result) return null;

  const { percentageScore, totalCorrect, totalQuestions, timeTakenSeconds,
          sectionBreakdowns, gradedAnswers } = result;
  const isGraded = result.evidenceType === 'server_graded';

  const grade = result.evidenceType !== 'server_graded' ? 'Not graded' : percentageScore >= 85 ? 'Excellent' :
                percentageScore >= 70 ? 'Good' :
                percentageScore >= 50 ? 'Average' : 'Needs Work';

  const gradeColor = percentageScore >= 85 ? 'assessment-grade--excellent' :
                     percentageScore >= 70 ? 'assessment-grade--good' :
                     percentageScore >= 50 ? 'assessment-grade--average' : 'assessment-grade--poor';

  return (
    <div className="assessment-result-screen">
      <StatusMessage tone="info" message={result.evidenceType === 'server_graded'
        ? 'Server graded against the saved question snapshot. This is self-study evidence, not a proctored certification.'
        : 'The server received this submission after the permitted window. Answers were not graded and no competency credit was awarded.'} />
      <div className="assessment-result-hero">
        <div className={`assessment-result-score ${gradeColor}`}>
          {result.evidenceType === 'server_graded' ? `${percentageScore}%` : 'Not graded'}
        </div>
        <h1 className="assessment-result-grade">{grade}</h1>
        <p className="assessment-result-summary">
          {isGraded ? `${totalCorrect} of ${totalQuestions} correct` : `${totalQuestions} questions`} · {formatTime(timeTakenSeconds)} taken · {assessmentType === 'mock' ? 'Mock Assessment' : 'CodeVita Assessment'}
        </p>
      </div>

      {isGraded && <div className="assessment-section-grid">
        {sectionBreakdowns.map((s: SectionBreakdown) => (
          <div key={s.section} className="assessment-section-card">
            <div className="assessment-section-name">{s.section}</div>
            <div className="assessment-section-score">{s.score}%</div>
            <div className="assessment-section-bar-track">
              <div
                className="assessment-section-bar-fill"
                style={{ width: `${s.score}%` }}
              />
            </div>
            <div className="assessment-section-fraction">{s.correct}/{s.total}</div>
          </div>
        ))}
      </div>}

      {weakSections.length > 0 && (
        <div className="assessment-reco-list">
          <h2 className="assessment-reco-title">Shore up your weak sections</h2><p><Link to="/learn/connections">Inspect and confirm a bounded remedial practice route</Link>. Existing results remain unchanged; new teaching requires content review.</p>
          {recommendationsLoading && <div role="status">Loading recommendations…</div>}
          {recommendationsError && (
            <StatusMessage
              tone="error"
              message="Section recommendations could not be loaded."
              action={<button type="button" className="reference-outline" onClick={() => void loadRecommendations()}>Retry</button>}
            />
          )}
          {!recommendationsLoading && !recommendationsError && recommendations.length === 0 && (
            <div role="status">No recommendations are available for these sections.</div>
          )}
          {recommendations.map((rec) => (
            <div key={rec.section} className="assessment-reco-group">
              <div className="assessment-reco-section">{rec.section}</div>
              <ul className="assessment-reco-items">
                {rec.resources.map((r) => (
                  <li key={r.id}>
                    <a href={r.link} target="_blank" rel="noopener noreferrer" className="assessment-reco-link">
                      {r.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      <div className="assessment-review-list">
        <h2 className="assessment-review-title">{isGraded ? 'Question Review' : 'Review questions for practice'}</h2>
        {gradedAnswers.map((a: GradedAnswer, i) => (
          <div
            key={a.questionId}
            className={`assessment-review-item${isGraded ? a.isCorrect ? ' assessment-review-item--correct' : ' assessment-review-item--wrong' : ''}`}
          >
            <button
              className="assessment-review-toggle"
              onClick={() => setExpandedId(expandedId === a.questionId ? null : a.questionId)}
            >
              {isGraded && <span className="assessment-review-indicator">
                {a.isCorrect ? '✓' : '✗'}
              </span>}
              <span className="assessment-review-q-num">Q{i + 1}</span>
              <span className="assessment-review-q-text">{a.questionText}</span>
              <span className="assessment-review-chevron">
                {expandedId === a.questionId ? '▲' : '▼'}
              </span>
            </button>

            {expandedId === a.questionId && (
              <div className="assessment-review-detail">
                <ul className="assessment-review-options">
                  {a.options.map((opt, idx) => (
                    <li
                      key={idx}
                      className={`assessment-review-option
                        ${idx === a.correctAnswerIndex ? 'assessment-review-option--correct' : ''}
                        ${idx === a.selectedOptionIndex && !a.isCorrect ? 'assessment-review-option--wrong' : ''}
                      `}
                    >
                      <span className="assessment-option-label">
                        {String.fromCharCode(65 + idx)}
                      </span>
                      {opt}
                    </li>
                  ))}
                </ul>
                {a.explanation && (
                  <div className="assessment-explanation">
                    <span className="assessment-explanation-icon">💡</span>
                    {a.explanation}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="assessment-result-actions">
        <button className="assessment-btn-primary" onClick={resetAssessment}>
          Take Another Assessment
        </button>
      </div>
    </div>
  );
}

function AssessmentWorkspace({ variant }: AssessmentEngineProps) {
  const status = useAssessmentStore((s) => s.status);
  const { mode } = useAppTheme();
  useEffect(() => {
    const current = useAssessmentStore.getState();
    if (current.assessmentType && current.assessmentType !== variant) current.resetAssessment();
  }, [variant]);

  return (
    <div className="assessment-engine" data-theme={mode}>
      {status === 'idle' && <StartScreen variant={variant} />}
      {status === 'in-progress' && <QuizInterface />}
      {status === 'completed' && <ResultScreen />}
    </div>
  );
}

export function AssessmentEngine(props: AssessmentEngineProps) {
  const owner = useAuthStore(state => state.user?.id);
  return <AssessmentWorkspace key={`${owner ?? 'guest'}:${props.variant}`} {...props} />;
}

export default AssessmentEngine;
