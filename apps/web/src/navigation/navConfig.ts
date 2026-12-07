import {
  LayoutDashboard,
  UserCircle2,
  Target,
  Route,
  FolderKanban,
  Layers,
  FileText,
  ClipboardList,
  Code2,
  BookOpen,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  /** Unique key used as the React key */
  key: string;
  /** Human-readable label shown in the sidebar */
  label: string;
  /** Route path that maps to this item */
  path: string;
  /** Lucide icon component */
  icon: LucideIcon;
  /** Optional short description shown on hover tooltips (collapsed mode) */
  description?: string;
}

export interface NavGroup {
  /** Optional visual section heading; omit for the first ungrouped items */
  heading?: string;
  items: NavItem[];
}

/** -----------------------------------------------------------------------
 *  Global navigation configuration for Project Hail Mary.
 *  Order here matches the render order in the Sidebar.
 * ----------------------------------------------------------------------- */
export const NAV_GROUPS: NavGroup[] = [
  { heading: 'Learn', items: [
    { key: 'library', label: 'Library', path: '/', icon: LayoutDashboard, description: 'Public developer resources' },
    { key: 'learn', label: 'Learning Studio', path: '/learn', icon: BookOpen, description: 'Learn, practise and build independent skills' },
    { key: 'course-builder', label: 'Course Maker', path: '/learn/build', icon: BookOpen, description: 'Compose reviewed modules and company resources' },
    { key: 'learning-planner', label: 'Courses & Planner', path: '/learn/planner', icon: ClipboardList, description: 'Course catalogue, wishlist and study schedule' },
    { key: 'learning-connections', label: 'Practice & Projects', path: '/learn/connections', icon: Code2, description: 'Assessment follow-ups, practical labs and course projects' },
      { key: 'engineering-career', label: 'Engineering & Career', path: '/learn/career', icon: Code2, description: 'Full-stack course preview, engineering labs and private applications' },
      { key: 'specializations', label: 'Specializations', path: '/learn/specializations', icon: BookOpen, description: 'Planned course backlog and capacity-based release planning' },
      { key: 'learning-community', label: 'Project Community', path: '/learn/community', icon: Code2, description: 'Optional permissioned project discussion and peer feedback' },
    { key: 'path', label: 'Learning Path', path: '/path', icon: Route, description: 'Your ordered route through the catalog' },
    { key: 'missions', label: 'Mission Log', path: '/missions', icon: Target, description: 'Saved study and evidence history' },
    { key: 'tutorials', label: 'Tutorials & Labs', path: '/tutorials', icon: BookOpen, description: 'Practical developer guides' },
  ] },
  { heading: 'Practice', items: [
    { key: 'mock-tests', label: 'Mock Tests', path: '/mock-tests', icon: ClipboardList, description: 'Multiple-choice assessments' },
    { key: 'aptitude', label: 'Competitive Aptitude', path: '/aptitude', icon: Code2, description: 'Competitive aptitude assessments' },
  ] },
  { heading: 'Build', items: [
    { key: 'incubator', label: 'Project Incubator', path: '/incubator', icon: FolderKanban, description: 'Develop and record your projects' },
    { key: 'portfolio', label: 'Portfolio Builder', path: '/portfolio', icon: Layers, description: 'Choose your public project showcase' },
    { key: 'resume', label: 'Resume Generator', path: '/resume', icon: FileText, description: 'Prepare a resume from saved work' },
  ] },
  { heading: 'Profile', items: [
    { key: 'profile', label: 'Profile', path: '/profile', icon: UserCircle2, description: 'Account and profile settings' },
  ] },
];

/** Flat list of all nav items — useful for route registration or search. */
export const ALL_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);
