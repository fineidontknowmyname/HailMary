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
  return <div className="resource-metadata text-sm space-y-2">
    <p>Source: {resource.source || resourceDestination(resource.link)?.host || 'Unknown'}</p>
    <p>Level: {resource.difficulty || 'Unknown'} · Effort: {typeof minutes === 'number' && Number.isFinite(minutes) && minutes > 0 ? `${minutes} min (estimate)` : 'Unknown'}</p>
    <p>Prerequisites: {prerequisites.length ? prerequisites.join(', ') : 'Unknown'}</p>
    <p>Access terms: {review && pricing && ['free','freemium','paid'].includes(info?.access_model || '') ? <><span>{info?.access_model}</span> · <a className="underline" href={pricing.href} target="_blank" rel="noopener noreferrer">Pricing source (new tab)</a></> : 'Unknown; check the provider'}</p>
    <p>Certificate: {review && certificate && ['included','paid','none'].includes(info?.certificate || '') ? <>{info?.certificate} · <a className="underline" href={certificate.href} target="_blank" rel="noopener noreferrer">Certificate terms (new tab)</a></> : 'Unverified; no free certificate promised'}</p>
    <p>Last reviewed: {review && source ? <>{new Date(info!.reviewed_at!).toISOString().slice(0,10)} · <a className="underline" href={source.href} target="_blank" rel="noopener noreferrer">Review source (new tab)</a></> : 'Not recorded'}</p>
    <Link className="underline inline-block py-2" to={`/resources/report?resource=${encodeURIComponent(resource.id)}`}>Report a broken or outdated link</Link>
  </div>;
}
