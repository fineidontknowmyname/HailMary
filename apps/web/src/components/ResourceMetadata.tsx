import type { Intel } from '@hailmary/types';
import { Link } from 'react-router-dom';
import { resourceDestination } from '../lib/resourceAccess';
import { reviewedResource } from '../lib/discovery';
export function ResourceMetadata({ resource }: { resource: Intel }) {
  const info = resource.curation;
  const review = reviewedResource(resource);
  const source = resourceDestination(info?.review_source_url);
  const pricing = resourceDestination(info?.pricing_source_url);
  const certificate = resourceDestination(info?.certificate_source_url);
  const minutes = info?.estimated_minutes;
  const prerequisites = Array.isArray(info?.prerequisites) ? info.prerequisites.filter(value => typeof value === 'string' && value.trim()) : [];
  const provider = resource.source || resourceDestination(resource.link)?.host;
  const effort = typeof minutes === 'number' && Number.isFinite(minutes) && minutes > 0 ? `${minutes} min` : null;
  const access = review && pricing && ['free','freemium','paid'].includes(info?.access_model || '') ? info?.access_model : null;
  return <div className="resource-metadata">
    <ul className="learner-meta-tags" aria-label="Resource overview">
      {provider && <li>{provider}</li>}
      {resource.difficulty && resource.difficulty !== 'Unknown' && <li>{resource.difficulty}</li>}
      {effort && <li>{effort} est.</li>}
      {access && <li>{access}</li>}
    </ul>
    <details className="learner-detail resource-detail">
      <summary>Resource details</summary>
      {resource.understanding && <p><strong>What you'll learn</strong><br/>{resource.understanding}</p>}
      <dl>
        <div><dt>Prerequisites</dt><dd>{prerequisites.length ? prerequisites.join(', ') : 'Not specified'}</dd></div>
        <div><dt>Study time</dt><dd>{effort ? `${effort} (estimate)` : 'Not specified'}</dd></div>
        <div><dt>Access</dt><dd>{access && pricing ? <a href={pricing.href} target="_blank" rel="noopener noreferrer">{access} · Provider terms</a> : 'Check provider terms'}</dd></div>
        <div><dt>Certificate</dt><dd>{review && certificate && ['included','paid','none'].includes(info?.certificate || '') ? <a href={certificate.href} target="_blank" rel="noopener noreferrer">{info?.certificate} · Provider terms</a> : 'Not verified'}</dd></div>
        <div><dt>Last reviewed</dt><dd>{review && source ? <a href={source.href} target="_blank" rel="noopener noreferrer">{new Date(info!.reviewed_at!).toISOString().slice(0,10)}</a> : 'Not recorded'}</dd></div>
      </dl>
      <p>Sign in to track study. Opening a resource does not mark it complete. Providers may have their own access requirements.</p>
      <Link to={`/resources/report?resource=${encodeURIComponent(resource.id)}`}>Report a link</Link>
    </details>
  </div>;
}
