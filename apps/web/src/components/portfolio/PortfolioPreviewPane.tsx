import { useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, Monitor, Smartphone } from 'lucide-react';
import type { PortfolioPageData, PortfolioPreviewIssue } from '@hailmary/types/src/portfolio';
import { PortfolioRenderer } from '../portfolio-templates/PortfolioRenderer';
import { tabForIssueField } from './portfolioEditorUtils';
import type { PortfolioEditorTab } from './types';

export interface PortfolioPreviewPaneProps {
  data: PortfolioPageData;
  hasUnsavedDraftEdits: boolean;
  freshPreviewRequired: boolean;
  issues: PortfolioPreviewIssue[];
  canPublish: boolean;
  revision: number;
  onJumpToTab?: (tab: PortfolioEditorTab) => void;
}

export function PortfolioPreviewPane({
  data,
  hasUnsavedDraftEdits,
  freshPreviewRequired,
  issues,
  canPublish,
  revision,
  onJumpToTab,
}: PortfolioPreviewPaneProps) {
  const [viewportMode, setViewportMode] = useState<'desktop' | 'mobile'>('desktop');

  let stateBadge: { label: string; tone: 'ready' | 'blocked' | 'stale'; icon: React.ReactNode };
  if (hasUnsavedDraftEdits) {
    stateBadge = {
      label: 'Unsaved edits · Save draft & Preview to publish',
      tone: 'stale',
      icon: <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
    };
  } else if (freshPreviewRequired) {
    stateBadge = {
      label: 'Fresh preview required before Publish',
      tone: 'stale',
      icon: <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
    };
  } else if (issues.length > 0) {
    stateBadge = {
      label: `Blocked · ${issues.length} ${issues.length === 1 ? 'issue' : 'issues'} to resolve`,
      tone: 'blocked',
      icon: <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
    };
  } else if (canPublish) {
    stateBadge = {
      label: `Preview verified · Rev #${revision} ready`,
      tone: 'ready',
      icon: <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
    };
  } else {
    stateBadge = {
      label: 'Preview',
      tone: 'stale',
      icon: <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
    };
  }

  const toneColor =
    stateBadge.tone === 'ready'
      ? 'var(--green)'
      : stateBadge.tone === 'blocked'
        ? 'var(--red)'
        : 'var(--warning)';

  return (
    <section
      className="reference-panel flex flex-col min-w-0 overflow-hidden"
      aria-label="Live themed preview"
    >
      {/* Preview Toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b"
        style={{ borderColor: 'var(--line)', background: 'var(--surface2)' }}
      >
        <div className="min-w-0 flex items-center gap-2">
          <span style={{ color: toneColor }}>{stateBadge.icon}</span>
          <span className="text-xs font-mono truncate" style={{ color: 'var(--ink)' }}>
            {stateBadge.label}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0" role="group" aria-label="Preview viewport">
          <button
            type="button"
            aria-pressed={viewportMode === 'desktop'}
            onClick={() => setViewportMode('desktop')}
            className="reference-chip inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
            style={{ minHeight: 36 }}
          >
            <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
            Desktop
          </button>
          <button
            type="button"
            aria-pressed={viewportMode === 'mobile'}
            onClick={() => setViewportMode('mobile')}
            className="reference-chip inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
            style={{ minHeight: 36 }}
          >
            <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
            Mobile
          </button>
        </div>
      </div>

      {/* Blocked Issues Bar (clickable jump to relevant tab) */}
      {!hasUnsavedDraftEdits && !freshPreviewRequired && issues.length > 0 && (
        <div
          className="px-4 py-2.5 border-b flex flex-wrap items-center gap-2 text-xs"
          style={{
            borderColor: 'var(--line)',
            background: 'color-mix(in srgb, var(--red) 8%, var(--surface))',
          }}
          role="alert"
        >
          <span className="font-semibold" style={{ color: 'var(--red)' }}>
            Fix before publishing:
          </span>
          {issues.map((issue, idx) => {
            const targetTab = tabForIssueField(issue.field);
            return (
              <button
                key={`${issue.code}-${issue.field}-${idx}`}
                type="button"
                onClick={() => onJumpToTab?.(targetTab)}
                className="underline underline-offset-2 text-left hover:opacity-80"
                style={{ color: 'var(--ink)' }}
              >
                {issue.message} ({targetTab})
              </button>
            );
          })}
        </div>
      )}

      {/* Preview Canvas */}
      <div
        className="p-3 sm:p-4 overflow-auto"
        style={{ background: 'var(--bg)', maxHeight: '780px', minHeight: '480px' }}
      >
        {viewportMode === 'desktop' ? (
          <div
            className="w-full border overflow-hidden shadow-sm"
            style={{ borderColor: 'var(--line)', background: 'var(--surface)' }}
            data-preview-viewport="desktop"
          >
            <div
              className="flex items-center gap-2 px-3 py-2 border-b text-[11px] font-mono"
              style={{ borderColor: 'var(--line)', background: 'var(--surface2)', color: 'var(--muted)' }}
            >
              <span className="inline-flex gap-1" aria-hidden="true">
                <span className="h-2 w-2 rounded-full border" style={{ borderColor: 'var(--control-border)' }} />
                <span className="h-2 w-2 rounded-full border" style={{ borderColor: 'var(--control-border)' }} />
                <span className="h-2 w-2 rounded-full border" style={{ borderColor: 'var(--control-border)' }} />
              </span>
              <span className="truncate">
                /u/{data.profile.username?.trim() || 'your-handle'} · {data.profile.portfolio_theme}
              </span>
            </div>
            <PortfolioRenderer data={data} viewport="desktop" previewMode />
          </div>
        ) : (
          <div className="flex justify-center">
            <div
              className="w-[390px] max-w-full border-2 rounded-2xl overflow-hidden shadow-md"
              style={{ borderColor: 'var(--ink)', background: 'var(--surface)' }}
              data-preview-viewport="mobile"
            >
              <div
                className="flex items-center justify-between px-4 py-2 border-b text-[11px] font-mono"
                style={{ borderColor: 'var(--line)', background: 'var(--surface2)', color: 'var(--muted)' }}
              >
                <span>390px mobile</span>
                <span className="truncate">/u/{data.profile.username?.trim() || 'your-handle'}</span>
              </div>
              <div className="max-h-[660px] overflow-y-auto">
                <PortfolioRenderer data={data} viewport="mobile" previewMode />
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
