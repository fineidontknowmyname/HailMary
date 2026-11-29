import type { Intel } from '@hailmary/types';
import { PlayCircle, FileText, Code, ExternalLink } from 'lucide-react';
import { ResourceMetadata } from './ResourceMetadata';
import { ResourceActions } from './ResourceAccess';
import { useAppTheme } from '../lib/ThemeProvider';

interface IntelCardProps {
  intel: Intel;
  onStartSession?: () => void;
  checkingAuth?: boolean;
}

export function IntelCard({ intel, onStartSession, checkingAuth }: IntelCardProps) {
  const { theme } = useAppTheme();
  const icon = () => {
    switch (intel.type) {
      case 'video': return <PlayCircle className="h-5 w-5" aria-hidden="true" />;
      case 'opensource': return <Code className="h-5 w-5" aria-hidden="true" />;
      case 'doc': return <FileText className="h-5 w-5" aria-hidden="true" />;
      default: return <ExternalLink className="h-5 w-5" aria-hidden="true" />;
    }
  };

  return (
    <article className="resource-card" style={{ color: theme.heading }}>
      <div>
        <div className="resource-card-meta reference-label">
          <span>{intel.type}</span>
          <span>{intel.depth}</span>
        </div>
        <div className="resource-book">
          <div className="resource-card-icon" style={{ color: theme.accentText }}>{icon()}</div>
          <h3>{intel.title}</h3>
          <p>{intel.description}</p>
        </div>
        <div className="resource-card-learning">
          <span className="reference-label">[ YOU WILL LEARN ]</span>
          <p>{intel.understanding || 'Core concepts'}</p>
        </div>
      </div>
      <ResourceMetadata resource={intel} />
      <div className="resource-card-foot">
        <span className="reference-label">RESOURCE / {intel.type}</span>
        <ResourceActions resource={intel} onTrack={onStartSession} checkingAuth={checkingAuth} />
      </div>
    </article>
  );
}
