import type { ShowcaseClaim } from '@hailmary/types/src/evidenceShowcase';
import type {
  PortfolioIdentity,
  PortfolioImage,
  PortfolioProject,
  PortfolioTheme,
} from '@hailmary/types/src/portfolio';

export type PortfolioViewport = 'auto' | 'desktop' | 'mobile';

export interface PublicProfile extends Omit<PortfolioIdentity, 'headline'> {
  username: string | null;
  headline?: string | null;
  portfolio_theme: PortfolioTheme | string | null;
  photo?: PortfolioImage | null;
}

export interface PublicProject extends Omit<PortfolioProject, 'created_at' | 'featured'> {
  created_at: string | null;
  featured?: boolean;
}

export interface PortfolioTemplateProps {
  profile: PublicProfile;
  projects: PublicProject[];
  evidence?: ShowcaseClaim[];
  viewport?: PortfolioViewport;
  previewMode?: boolean;
}

export const PORTFOLIO_THEMES = [
  { id: 'editorial', label: 'Editorial', blurb: 'Bold indigo-and-lime magazine layout with a light/dark toggle.' },
  { id: 'minimal', label: 'Minimal', blurb: 'Quiet, typographic, lots of whitespace. Neutral palette.' },
  { id: 'terminal', label: 'Terminal', blurb: 'Monospace dark console aesthetic for backend and systems folks.' },
] as const;

export type PortfolioThemeId = (typeof PORTFOLIO_THEMES)[number]['id'];

export function resolveThemeId(value: string | null | undefined): PortfolioThemeId {
  return PORTFOLIO_THEMES.some((t) => t.id === value) ? (value as PortfolioThemeId) : 'editorial';
}
