export interface AppTheme {
  mode: 'light' | 'dark';
  bgBase: string;
  bgPanel: string;
  headerBg: string;
  cardBg: string;
  cardBorder: string;
  cardBorderStrong: string;
  heading: string;
  body: string;
  muted: string;
  dim: string;
  accentText: string;
  accentBorder: string;
  accentBorderStrong: string;
  accentSoftBg: string;
  electricText: string;
  inputBg: string;
  inputBorder: string;
  shadowCard: string;
  shadowPanel: string;
}

const tokens = {
  bgBase: 'var(--bg)',
  bgPanel: 'var(--surface)',
  headerBg: 'var(--header-bg)',
  cardBg: 'var(--surface)',
  cardBorder: 'var(--line)',
  cardBorderStrong: 'var(--line)',
  heading: 'var(--ink)',
  body: 'var(--ink)',
  muted: 'var(--muted)',
  dim: 'var(--muted)',
  accentText: 'var(--red)',
  accentBorder: 'var(--line)',
  accentBorderStrong: 'var(--red)',
  accentSoftBg: 'var(--surface2)',
  electricText: 'var(--red)',
  inputBg: 'var(--surface)',
  inputBorder: 'var(--control-border)',
  shadowCard: 'var(--shadow)',
  shadowPanel: 'var(--shadow)',
};

export const DARK_THEME: AppTheme = { mode: 'dark', ...tokens };
export const LIGHT_THEME: AppTheme = { mode: 'light', ...tokens };

export const FONT_DISPLAY = "'Instrument Serif', serif";
export const FONT_HEADING = "'DM Sans', sans-serif";
export const FONT_BODY = "'DM Sans', sans-serif";

export const GLASS_CARD_CLASS = 'reference-panel';

export function glassCardStyle(theme: AppTheme): React.CSSProperties {
  return {
    background: `var(--surface, ${theme.cardBg})`,
    borderColor: `var(--line, ${theme.cardBorder})`,
  };
}

export function accentHoverShadow(theme: AppTheme): string {
  return `var(--shadow, ${theme.shadowCard})`;
}

export const NOISE_BG = 'none';
export const DOT_GRID_BG = 'none';
