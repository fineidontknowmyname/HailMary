import { useState } from 'react';
import { X, Compass, ExternalLink, Clock, BrainCircuit, ArrowRight } from 'lucide-react';
import { useAppTheme } from '../lib/ThemeProvider';

const STORAGE_KEY = 'hailmary_onboarding_dismissed';

function readDismissed(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

interface OnboardingCardProps {
  completedCount: number;
}

export function OnboardingCard({ completedCount }: OnboardingCardProps) {
  const { theme } = useAppTheme();
  const [dismissed, setDismissed] = useState(readDismissed);

  if (dismissed || completedCount > 0) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(STORAGE_KEY, '1');
    } catch {
      setDismissed(true);
    }
    setDismissed(true);
  };

  const steps = [
    [Compass, 'Choose a topic', 'Use the search and filters to find a resource for your goal.'],
    [ExternalLink, 'Open the resource', 'Use Open resource without signing in to HailMary. External sites may have their own requirements.'],
    [Clock, 'Track if useful', 'Sign in and choose Track study session to save time and learning records.'],
    [BrainCircuit, 'Reflect or assess', 'Explain what you learned or take an assessment. AI review, self-report, and server-graded results stay distinct.'],
    [ArrowRight, 'Choose a next step', 'Review saved feedback and use your Mission Log or recommendations to decide what to practice next.'],
  ] as const;

  return (
    <div
      className="reference-panel mx-auto mb-8 w-full max-w-3xl p-5"
      style={{ background: theme.cardBg, borderColor: theme.cardBorder }}
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold" style={{ color: theme.heading }}>How HailMary works</h2>
          <p className="text-sm" style={{ color: theme.muted }}>
            Public resource access needs no HailMary account. Opening a link or tracking time does not demonstrate correctness.
          </p>
        </div>
        <button onClick={dismiss} aria-label="Dismiss" className="p-1" style={{ color: theme.muted }}>
          <X className="h-4 w-4" />
        </button>
      </div>

      <ol className="grid gap-4 sm:grid-cols-2">
        {steps.map(([Icon, title, desc], i) => (
          <li key={title} className="flex-1">
            <div className="flex items-center gap-2">
              <Icon className="h-4 w-4 shrink-0" style={{ color: theme.accentText }} />
              <span className="text-xs font-mono" style={{ color: theme.muted }}>Step {i + 1}</span>
            </div>
            <div className="mt-1 text-sm font-semibold" style={{ color: theme.heading }}>{title}</div>
            <div className="mt-0.5 text-xs" style={{ color: theme.muted }}>{desc}</div>
          </li>
        ))}
      </ol>
    </div>
  );
}
