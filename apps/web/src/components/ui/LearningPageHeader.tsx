import { Link } from 'react-router-dom';

interface LearningPageHeaderProps {
  title: string;
  description?: string;
  links: readonly { to: string; label: string }[];
}

export function LearningPageHeader({ title, description, links }: LearningPageHeaderProps) {
  return (
    <header className="learning-page-header">
      <h1>{title}</h1>
      {description && <p>{description}</p>}
      <details className="learner-detail related-page-links"><summary>Related pages</summary><nav className="learning-actions" aria-label={`${title} related pages`}>
        {links.map(({ to, label }) => <Link key={to} to={to}>{label}</Link>)}
      </nav></details>
    </header>
  );
}
