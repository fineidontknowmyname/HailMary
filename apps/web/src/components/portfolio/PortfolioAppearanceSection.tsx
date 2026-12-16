import { useId } from 'react';
import { Check, Copy, ExternalLink, EyeOff } from 'lucide-react';
import type { PortfolioLiveStatus, PortfolioTheme } from '@hailmary/types/src/portfolio';
import { PORTFOLIO_THEMES, type PortfolioThemeId } from '../portfolio-templates/types';

export interface PortfolioAppearanceSectionProps {
  theme: PortfolioTheme;
  handle: string | null;
  reservedHandle?: string;
  live: PortfolioLiveStatus | null;
  hasUnpublishedChanges: boolean;
  fieldErrors: Record<string, string>;
  disabled?: boolean;
  copied?: boolean;
  unpublishing?: boolean;
  onThemeChange: (theme: PortfolioTheme) => void;
  onHandleChange: (handle: string | null) => void;
  onCopyLink: () => void;
  onRequestUnpublish: () => void;
}

const THEME_SWATCHES: Record<PortfolioThemeId, { bg: string; bar: string; accent: string }> = {
  editorial: { bg: '#F5F5F7', bar: '#4B3CE0', accent: '#D4F547' },
  minimal: { bg: '#FFFFFF', bar: '#111111', accent: '#E5E5E5' },
  terminal: { bg: '#0B0E0C', bar: '#111613', accent: '#5BE38B' },
};

export function PortfolioAppearanceSection({
  theme,
  handle,
  reservedHandle,
  live,
  hasUnpublishedChanges,
  fieldErrors,
  disabled = false,
  copied = false,
  unpublishing = false,
  onThemeChange,
  onHandleChange,
  onCopyLink,
  onRequestUnpublish,
}: PortfolioAppearanceSectionProps) {
  const handleInputId = useId();
  const handleError = fieldErrors['handle'];
  const themeError = fieldErrors['theme'];

  return (
    <div className="space-y-6">
      {/* Theme selection */}
      <section className="space-y-3" aria-label="Portfolio theme">
        <div>
          <h3 className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>
            Theme
          </h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
            All themes share your profile, featured projects, outcomes, and links. Switch anytime in draft.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" role="radiogroup" aria-label="Choose portfolio theme">
          {PORTFOLIO_THEMES.map((option) => {
            const selected = option.id === theme;
            const swatch = THEME_SWATCHES[option.id];
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={disabled}
                onClick={() => onThemeChange(option.id)}
                className="border p-3.5 text-left transition-colors disabled:opacity-50"
                style={{
                  borderColor: selected ? 'var(--red)' : 'var(--line)',
                  background: selected ? 'var(--surface2)' : 'var(--surface)',
                }}
              >
                <div
                  className="mb-3 h-10 w-full border overflow-hidden flex flex-col"
                  style={{ borderColor: 'var(--line)', background: swatch.bg }}
                  aria-hidden="true"
                >
                  <div className="h-4 w-full flex items-center px-2 gap-1" style={{ background: swatch.bar }}>
                    <span className="h-1.5 w-4 rounded-full" style={{ background: swatch.accent }} />
                  </div>
                  <div className="flex-1 p-1.5 flex items-center gap-1.5">
                    <span className="h-1.5 w-8" style={{ background: swatch.bar, opacity: 0.4 }} />
                    <span className="h-1.5 w-5" style={{ background: swatch.accent }} />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>
                    {option.label}
                  </span>
                  {selected && (
                    <span
                      className="inline-flex items-center gap-1 text-[11px] font-mono"
                      style={{ color: 'var(--red)' }}
                    >
                      <Check className="h-3 w-3" aria-hidden="true" />
                      Active
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                  {option.blurb}
                </p>
              </button>
            );
          })}
        </div>

        {themeError && (
          <p role="alert" className="text-xs font-medium" style={{ color: 'var(--red)' }}>
            {themeError}
          </p>
        )}
      </section>

      {/* Public handle */}
      <section className="space-y-2.5 pt-4 border-t" style={{ borderColor: 'var(--line)' }} aria-label="Portfolio address">
        <label htmlFor={handleInputId} className="block text-sm font-semibold" style={{ color: 'var(--ink)' }}>
          Portfolio address
        </label>
        <p className="text-xs" style={{ color: 'var(--muted)' }}>
          Use 3–30 letters, numbers, underscores, or hyphens. Visitors open your page at{' '}
          <code className="font-mono">/u/{handle?.trim() || 'your-handle'}</code>.
        </p>

        <div className="flex items-stretch">
          <span
            className="inline-flex items-center border border-r-0 px-3 text-xs font-mono select-none"
            style={{
              borderColor: handleError ? 'var(--red)' : 'var(--control-border)',
              background: 'var(--surface2)',
              color: 'var(--muted)',
            }}
          >
            /u/
          </span>
          <input
            id={handleInputId}
            type="text"
            value={handle ?? ''}
            maxLength={30}
            disabled={disabled}
            placeholder="your-handle"
            aria-invalid={Boolean(handleError)}
            aria-describedby={handleError ? `${handleInputId}-error` : undefined}
            onChange={(e) => {
              const next = e.target.value;
              onHandleChange(next === '' ? null : next);
            }}
            className="reference-input flex-1 min-w-0"
            style={{ borderColor: handleError ? 'var(--red)' : 'var(--control-border)' }}
          />
        </div>

        {handleError && (
          <p id={`${handleInputId}-error`} role="alert" className="text-xs font-medium" style={{ color: 'var(--red)' }}>
            {handleError}
          </p>
        )}

        {reservedHandle && reservedHandle !== handle && (
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            Your previous handle <code className="font-mono">/u/{reservedHandle}</code> remains reserved until you publish a new address.
          </p>
        )}
      </section>

      {/* Live page summary */}
      <section className="space-y-3 pt-4 border-t" style={{ borderColor: 'var(--line)' }} aria-label="Live page status">
        <h3 className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>
          Public visibility
        </h3>

        {live ? (
          <div className="border p-4 space-y-3" style={{ borderColor: 'var(--line)', background: 'var(--surface2)' }}>
            <div className="space-y-1">
              <div className="text-xs font-mono uppercase tracking-wider" style={{ color: 'var(--green)' }}>
                Live at
              </div>
              <code className="block text-xs sm:text-sm break-all font-mono" style={{ color: 'var(--ink)' }}>
                {live.url}
              </code>
              {hasUnpublishedChanges && (
                <p className="text-xs" style={{ color: 'var(--warning)' }}>
                  Visitors currently see the last published version until you save, preview, and publish your draft changes.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onCopyLink}
                className="reference-outline inline-flex items-center gap-1.5 px-3 py-2 text-xs"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                {copied ? 'Copied' : 'Copy link'}
              </button>

              <a
                href={live.url}
                target="_blank"
                rel="noopener noreferrer"
                className="reference-primary !inline-flex items-center gap-1.5 px-3 py-2 text-xs no-underline"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Open live page
              </a>

              <button
                type="button"
                disabled={disabled || unpublishing}
                onClick={onRequestUnpublish}
                className="reference-outline inline-flex items-center gap-1.5 px-3 py-2 text-xs ml-auto"
                style={{ borderColor: 'var(--red)', color: 'var(--red)' }}
              >
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                {unpublishing ? 'Unpublishing…' : 'Unpublish'}
              </button>
            </div>
          </div>
        ) : (
          <div className="border border-dashed p-4 text-xs space-y-1" style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}>
            <p className="m-0 font-medium" style={{ color: 'var(--ink)' }}>
              Not published yet
            </p>
            <p className="m-0">
              Complete Save draft → Preview → Publish to make your portfolio public.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
