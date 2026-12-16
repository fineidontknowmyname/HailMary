import type { PortfolioPageData } from '@hailmary/types/src/portfolio';
import EditorialTemplate from './EditorialTemplate';
import MinimalTemplate from './MinimalTemplate';
import TerminalTemplate from './TerminalTemplate';
import { resolveThemeId, type PortfolioViewport } from './types';

export interface PortfolioRendererProps {
  data: PortfolioPageData;
  viewport?: PortfolioViewport;
  previewMode?: boolean;
}

/**
 * Shared portfolio renderer used by both the editor's themed preview pane and
 * the public visitor page. Accepts `PortfolioPageData` directly and preserves
 * the backend-supplied project order.
 */
export function PortfolioRenderer({
  data,
  viewport = 'auto',
  previewMode = false,
}: PortfolioRendererProps) {
  const themeId = resolveThemeId(data.profile.portfolio_theme);
  const Template =
    themeId === 'minimal'
      ? MinimalTemplate
      : themeId === 'terminal'
        ? TerminalTemplate
        : EditorialTemplate;

  return (
    <Template
      profile={data.profile}
      projects={data.projects}
      evidence={data.evidence}
      viewport={viewport}
      previewMode={previewMode}
    />
  );
}

export default PortfolioRenderer;
