import type { Intel } from '@hailmary/types';
import { Link } from 'react-router-dom';
import { resourceDestination } from '../lib/resourceAccess';

export function ResourceLink({ link, title, className = 'reference-primary p-3' }: { link: unknown; title: string; className?: string }) {
  const destination = resourceDestination(link);
  if (!destination) return <p role="status" className="text-sm">Resource link unavailable. Choose another resource; tracking does not repair a missing link.</p>;
  return <a href={destination.href} target={destination.external ? '_blank' : undefined} rel={destination.external ? 'noopener noreferrer' : undefined} className={className} aria-label={`Open resource: ${title}${destination.external ? ' (external site, new tab)' : ' (within HailMary)'}`}>
    Open resource <span className="block text-xs mt-1">{destination.external ? `${destination.host} · external site · new tab` : 'Within HailMary'}</span>
  </a>;
}
export function ResourceActions({ resource, onTrack, checkingAuth = false }: { resource: Intel; onTrack?: () => void; checkingAuth?: boolean }) {
  return <div className="resource-access-actions">
    <ResourceLink link={resource.link} title={resource.title} />
    <Link className="reference-outline p-3" to={`/learn/build?resourceId=${encodeURIComponent(resource.id)}`}>Find reviewed course mappings</Link>
    {onTrack && <button type="button" className="reference-outline p-3" disabled={checkingAuth} onClick={onTrack}>{checkingAuth ? 'Checking sign-in...' : 'Track study session'}</button>}
    <p className="text-xs resource-access-note">Open without a HailMary account. Sign in to track time and save learning records. Opening a link does not mark it complete. External pages may be unavailable or have their own account requirements.</p>
  </div>;
}
