import type { Intel } from '@hailmary/types';
import { Link } from 'react-router-dom';
import { resourceDestination } from '../lib/resourceAccess';

export function ResourceLink({ link, title, className = 'reference-primary p-3' }: { link: unknown; title: string; className?: string }) {
  const destination = resourceDestination(link);
  if (!destination) return <p role="status" className="text-sm">Resource link unavailable.</p>;
  return <a href={destination.href} target={destination.external ? '_blank' : undefined} rel={destination.external ? 'noopener noreferrer' : undefined} className={className} aria-label={`Open resource: ${title}${destination.external ? ' (external site, new tab)' : ' (within HailMary)'}`}>
    Open resource {destination.external && <span aria-hidden="true">↗</span>}
  </a>;
}
export function ResourceActions({ resource, onTrack, checkingAuth = false }: { resource: Intel; onTrack?: () => void; checkingAuth?: boolean }) {
  return <div className="resource-access-actions">
    <ResourceLink link={resource.link} title={resource.title} />
    <div className="resource-secondary-actions">
      {onTrack && <button type="button" className="reference-outline p-3" disabled={checkingAuth} onClick={onTrack}>{checkingAuth ? 'Checking sign-in…' : 'Track study'}</button>}
      <Link className="reference-outline p-3" to={`/learn/build?resourceId=${encodeURIComponent(resource.id)}`}>Related courses</Link>
    </div>
  </div>;
}
