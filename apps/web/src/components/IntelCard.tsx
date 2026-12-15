import type { Intel } from '@hailmary/types';
import { ResourceMetadata } from './ResourceMetadata';
import { ResourceActions } from './ResourceAccess';
import { useAppTheme } from '../lib/ThemeProvider';
import { CourseCover } from './CourseCover';

interface IntelCardProps {
  intel: Intel;
  onStartSession?: () => void;
  checkingAuth?: boolean;
}

export function IntelCard({ intel, onStartSession, checkingAuth }: IntelCardProps) {
  const { theme } = useAppTheme();
  return (
    <article className="resource-card" style={{ color: theme.heading }}>
      <div>
        <div className="resource-card-meta reference-label">
          <span>{intel.type}</span>
          <span>{intel.depth}</span>
        </div>
        <div className="resource-book">
          <CourseCover subject={[intel.title,...(intel.tags??[]),...(intel.domains??[])].join(' ')}/>
          <h3>{intel.title}</h3>
          <p>{intel.description}</p>
        </div>
      </div>
      <ResourceMetadata resource={intel} />
      <div className="resource-card-foot">
        <ResourceActions resource={intel} onTrack={onStartSession} checkingAuth={checkingAuth} />
      </div>
    </article>
  );
}
