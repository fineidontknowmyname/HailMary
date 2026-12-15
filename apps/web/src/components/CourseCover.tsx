import { BarChart3, BrainCircuit, Braces, Cloud, Code2, Database, GitBranch, Laptop, Network, ShieldCheck, Terminal, Workflow, Boxes, Layers, Cpu, Server, LineChart, Globe, Binary, FileCode, CircuitBoard, Briefcase, Wrench } from 'lucide-react';

/** First-party course artwork: no provider logos, stock-photo URLs or third-party images. */
const subjects = {
  sql: { icon: Database, mark: 'SQL', name: 'Data & queries' },
  mongo: { icon: Database, mark: 'MONGO', name: 'Document databases' },
  python: { icon: Code2, mark: 'PY', name: 'Programming' },
  java: { icon: Braces, mark: 'JAVA', name: 'Programming' },
  cpp: { icon: Braces, mark: 'C++', name: 'Programming' },
  rust: { icon: Terminal, mark: 'RS', name: 'Programming' },
  web: { icon: Laptop, mark: 'WEB', name: 'Web development' },
  pythonStack: { icon: Layers, mark: 'PY WEB', name: 'Python full stack' },
  javaStack: { icon: Server, mark: 'JAVA', name: 'Java full stack' },
  mern: { icon: Boxes, mark: 'MERN', name: 'JavaScript full stack' },
  api: { icon: Workflow, mark: 'API', name: 'Backend & APIs' },
  cloud: { icon: Cloud, mark: 'OPS', name: 'Cloud & DevOps' },
  data: { icon: BarChart3, mark: 'DATA', name: 'Data analytics' },
  science: { icon: LineChart, mark: 'DS', name: 'Data science' },
  ai: { icon: BrainCircuit, mark: 'GEN AI', name: 'Generative AI' },
  ml: { icon: Cpu, mark: 'ML', name: 'Machine learning' },
  deep: { icon: CircuitBoard, mark: 'DL', name: 'Deep learning' },
  security: { icon: ShieldCheck, mark: 'SEC', name: 'Security' },
  git: { icon: GitBranch, mark: 'GIT', name: 'Version control' },
  docker: { icon: Boxes, mark: 'LAB', name: 'Containers' },
  algorithms: { icon: Network, mark: 'DSA', name: 'Problem solving' },
  competitive: { icon: Binary, mark: 'CP', name: 'Competitive programming' },
  postman: { icon: Workflow, mark: 'TEST', name: 'API testing' },
  aws: { icon: Cloud, mark: 'AWS', name: 'Cloud learning' },
  microsoft: { icon: Layers, mark: 'AZURE', name: 'Platform learning' },
  google: { icon: Globe, mark: 'GCP', name: 'Platform learning' },
  ibm: { icon: FileCode, mark: 'IBM', name: 'Platform learning' },
  engineering: { icon: Terminal, mark: 'ENG', name: 'Engineering' },
  labs: { icon: Wrench, mark: 'LABS', name: 'Developer practice' },
  career: { icon: Briefcase, mark: 'CAREER', name: 'Career practice' },
} as const;
type Subject = keyof typeof subjects;

function courseSubject(value: string): Subject {
  const s = value.toLowerCase();
  if (/career.practice|developer.labs/.test(s)) return 'labs';
  if (/engineering.career|career.studio|career.practice/.test(s)) return 'career';
  if (/python.full.stack/.test(s)) return 'pythonStack';
  if (/java.full.stack/.test(s)) return 'javaStack';
  if (/\bmern\b/.test(s)) return 'mern';
  if (/full[ -]?stack|frontend|front.end|react|html|css|web design/.test(s)) return 'web';
  if (/mongo/.test(s)) return 'mongo';
  if (/sql|database/.test(s)) return 'sql';
  if (/deep.learning|neural/.test(s)) return 'deep';
  if (/machine.learning/.test(s)) return 'ml';
  if (/generative|genai|artificial.intelligence|\bai\b/.test(s)) return 'ai';
  if (/data.science/.test(s)) return 'science';
  if (/data.analysis|analytics|statistics|visualization/.test(s)) return 'data';
  if (/cyber|security/.test(s)) return 'security';
  if (/docker|container/.test(s)) return 'docker';
  if (/company.aws|\baws\b/.test(s)) return 'aws';
  if (/company.microsoft|\bmicrosoft\b|azure/.test(s)) return 'microsoft';
  if (/company.google|google.learning|\bgcp\b/.test(s)) return 'google';
  if (/company.ibm|\bibm\b/.test(s)) return 'ibm';
  if (/devops|cloud|deploy/.test(s)) return 'cloud';
  if (/\bgit\b|github|version.control/.test(s)) return 'git';
  if (/postman|api.test/.test(s)) return 'postman';
  if (/backend|\bapi\b|server/.test(s)) return 'api';
  if (/competitive|interview/.test(s)) return 'competitive';
  if (/dsa|algorithm|problem.solving|data.structure/.test(s)) return 'algorithms';
  if (/python/.test(s)) return 'python';
  if (/java/.test(s)) return 'java';
  if (/\bcpp\b|c\+\+/.test(s)) return 'cpp';
  if (/rust/.test(s)) return 'rust';
  return 'engineering';
}

export function CourseCover({ subject, className = '' }: { subject: string; className?: string }) {
  const key = courseSubject(subject);
  const { icon: Icon, mark } = subjects[key];
  return <div className={`course-cover course-cover--${key} ${className}`} aria-hidden="true">
    <svg viewBox="0 0 320 160" preserveAspectRatio="xMidYMid slice" focusable="false">
      <g className="course-cover-grid">
        {[20, 60, 100, 140].map(y => <path key={y} d={`M0 ${y}H320`} />)}
        {[20, 60, 100, 140, 180, 220, 260, 300].map(x => <path key={x} d={`M${x} 0V160`} />)}
      </g>
      <circle className="course-cover-orbit" cx="252" cy="82" r="72" />
      <circle className="course-cover-orbit" cx="252" cy="82" r="52" />
      <path className="course-cover-trace" d="M0 128H54L84 100H122M320 29H292L280 41" />
      <circle className="course-cover-node" cx="54" cy="128" r="3.5" />
      <circle className="course-cover-node" cx="122" cy="100" r="3.5" />
      <rect className="course-cover-frame" x="177" y="29" width="108" height="108" rx="24" transform="rotate(-8 231 83)" />
      <svg x="202" y="54" width="58" height="58" viewBox="0 0 24 24"><Icon width="24" height="24" strokeWidth="1.25" /></svg>
      <text className="course-cover-mark" x="22" y="68" style={mark.length>5?{fontSize:25}:undefined}>{mark}</text>
      <path className="course-cover-line" d="M23 81H85" />
      <path className="course-cover-line secondary" d="M23 87H62" />
    </svg>
  </div>;
}
