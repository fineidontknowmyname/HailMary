import type { ReactNode } from 'react';
import { CourseCover } from './CourseCover';

export function CourseCard({ title, subject, description, status, metadata, actions, children }: {
  title: string;
  subject?: string;
  description: string;
  status?: string;
  metadata?: string[];
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return <article className="course-discovery-card">
    <CourseCover subject={subject ?? title}/>
    <div className="course-discovery-body">
      {status && <span className="course-card-status">{status}</span>}
      <h3>{title}</h3>
      <p className="course-card-description">{description}</p>
      {metadata && metadata.length > 0 && <ul className="course-card-meta" aria-label="Course overview">{metadata.map(m => <li key={m}>{m}</li>)}</ul>}
      {children}
      {actions && <div className="course-discovery-actions">{actions}</div>}
    </div>
  </article>;
}
