const PAGES = [
  ['/learn/community', 'Private Project Community', 'Optional permissioned peer discussion, moderation and ecosystem scope audit.', true],
  ['/learn/specializations', 'Specialization Backlog', 'Planned courses, shared prerequisites and reviewer release planning.', true],
  ['/learn/career', 'Engineering & Career Studio', 'Draft Python full-stack instruction, engineering labs and private career planning.', true],
  ['/learn/pilot', 'Learning Experience Pilot', 'Optional private learner pilot participation and session reports.', true],
  ['/learn/connections', 'Practice, Labs & Projects', 'Connect assessment follow-ups, practical labs and private course projects.', true],
  ['/learn/planner', 'Courses & Study Planner', 'Explore course plans, save a wishlist and schedule enrolled learning.', true],
  ['/learn', 'Learning Studio', 'Learn through worked examples, guided practice and independent SQL challenges.', true],
  ['/', 'Library', 'Browse public developer resources, courses, documentation and practice materials.'],
  ['/path', 'Learning Path', 'Organize your next learning steps and review your saved path.', true],
  ['/tutorials', 'Tutorials & Labs', 'Read practical Git, Docker, MongoDB and Postman guides.'],
  ['/mock-tests', 'Mock Tests', 'Practice with server-graded multiple-choice assessments.', true],
  ['/aptitude', 'Competitive Aptitude', 'Practice competitive aptitude assessments and review saved results.', true],
  ['/incubator', 'Project Incubator', 'Organize your projects and record their development.', true],
  ['/portfolio', 'Portfolio Builder', 'Choose which projects and profile details to publish.', true],
  ['/dashboard/portfolio', 'Portfolio Builder', 'Choose which projects and profile details to publish.', true],
  ['/resume', 'Resume Generator', 'Prepare a resume from your saved profile and projects.', true],
  ['/profile', 'Profile', 'Manage your HailMary account and profile.', true],
  ['/missions', 'Mission Log', 'Review saved study sessions and learning evidence.', true],
  ['/contribute', 'Contribute Resource', 'Suggest a developer resource for moderation.'],
  ['/resources/report', 'Report Resource', 'Report a broken or unsuitable learning resource.', true],
  ['/legal/terms', 'Terms of Service', 'Read the terms for using HailMary.'],
  ['/legal/privacy', 'Privacy Notice', 'Learn how HailMary handles account and learning data.'],
  ['/auth/sign-in', 'Sign in', 'Sign in to your HailMary account.', true],
  ['/auth/callback', 'Sign-in Return', 'Complete your HailMary sign-in.', true],
  ['/auth/recovery', 'Reset Password', 'Recover access to your HailMary account.', true],
  ['/update-password', 'Reset Password', 'Recover access to your HailMary account.', true],
].map(([path, title, description, privatePage = false]) => ({ path, title, description, privatePage }));
const RESERVED_HANDLES = ['learn', 'api', 'health', 'profile', 'missions', 'path', 'incubator', 'portfolio', 'resume', 'dashboard', 'tutorials', 'contribute', 'aptitude', 'mock-tests', 'update-password', 'login', 'signup', 'admin', 'auth', 'settings', 'assets', 'favicon.ico', 'legal', 'resources', 'u'];
function normalizedPath(pathname) { return pathname.replace(/\/+$/, '') || '/'; }
function portfolioHandle(pathname) {
  const path = normalizedPath(pathname);
  const explicit = path.startsWith('/u/');
  let handle;
  try { handle = decodeURIComponent(path.slice(explicit ? 3 : 1)); } catch { return null; }
  return /^[a-z0-9][a-z0-9_-]{2,29}$/i.test(handle) && (explicit || ['legal', 'resources'].includes(handle.toLowerCase()) || !RESERVED_HANDLES.includes(handle.toLowerCase())) ? handle : null;
}
function portfolioPath(handle) { return `${RESERVED_HANDLES.includes(handle.toLowerCase()) ? '/u/' : '/'}${encodeURIComponent(handle)}`; }
function pageForPath(pathname) {
  const path = normalizedPath(pathname);
  if (path.startsWith('/learn/enrollments/') || ['/learn/sql-legacy','/learn/build','/learn/review'].includes(path)) return { path, title: 'Learning Studio', description: 'Private version-pinned lessons, attempts and learning evidence.', privatePage: true };
  return PAGES.find(page => page.path === path) || null;
}
exports.PAGES = PAGES;
exports.RESERVED_HANDLES = RESERVED_HANDLES;
exports.normalizedPath = normalizedPath;
exports.portfolioHandle = portfolioHandle;
exports.pageForPath = pageForPath;
exports.portfolioPath = portfolioPath;
