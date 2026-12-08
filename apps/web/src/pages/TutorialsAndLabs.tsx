import { Link } from 'react-router-dom';
import { useAppTheme } from '../lib/ThemeProvider';

const TUTORIALS = [
  {
    title: 'Git & GitHub',
    desc: 'Survival guide for detached HEADs and root inits',
    href: '/tutorials/git-guide.html',
  },
  {
    title: 'Docker',
    desc: 'In the trenches: Volumes, networking, and container crashes',
    href: '/tutorials/docker-guide.html',
  },
  {
    title: 'MongoDB',
    desc: 'Edge cases for aggregation pipelines and indexing',
    href: '/tutorials/mongodb-guide.html',
  },
  {
    title: 'Postman',
    desc: 'Advanced API testing, variables, and auth hacks',
    href: '/tutorials/pstman.html',
  },
];

export default function TutorialsAndLabs() {
  const { theme } = useAppTheme();

  return (
    <div className="mx-auto max-w-5xl py-8 px-4 sm:px-6 lg:px-8"><p className="reference-panel p-4"><Link to="/learn/connections">Open structured labs with briefs, deliverables, rubrics and verification evidence</Link></p>
      <div className="mb-10 flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
        <div>
          <p className="reference-label">[ LEARN ]</p>
          <h1 className="flex items-center gap-3 text-3xl font-bold" style={{ color: theme.heading }}>
            Tutorials & Labs
          </h1>
          <p className="mt-2" style={{ color: theme.muted }}>
            Real-world survival guides for developers.
          </p>
        </div>

        <Link
          to="/contribute"
          className="reference-primary px-5 py-2.5 text-sm font-semibold transition-colors"
        >
          + Contribute Resource
        </Link>
      </div>

      <div className="grid max-w-3xl grid-cols-1 gap-4">
        <div className="space-y-3">
          {TUTORIALS.map((tutorial) => (
            <a
              key={tutorial.title}
              href={tutorial.href}
              className="reference-panel flex items-center justify-between p-6 transition-colors group hover:border-[var(--red)]"
            >
              <div>
                <h2 className="text-xl font-bold" style={{ color: theme.heading }}>
                  {tutorial.title}
                </h2>
                <p className="text-sm mt-1" style={{ color: theme.muted }}>{tutorial.desc}</p>
              </div>
              <div aria-hidden="true" style={{ color: theme.dim }}>
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </div>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
