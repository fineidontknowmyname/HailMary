import { skills } from '@hailmary/types/competencies.cjs';
import type { ResumeAnalysis, ResumeInput, SkillMention } from '@hailmary/types/src/candidate';

export const resumeRubric = 'resume-document-quality-1.0.0';

const patterns = skills.flatMap(skill => [skill.title, ...skill.aliases]
  .filter(label => label.length >= 2)
  .map(label => ({
    id: skill.id,
    expression: new RegExp('(?:^|[^a-zA-Z0-9+#])' + label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=$|[^a-zA-Z0-9+#])', 'i'),
  })));

export function skillMentions(text: string): SkillMention[] {
  const lines = text.split(/\n+/);
  const found = new Map<string, string>();
  for (const line of lines) {
    for (const { id, expression } of patterns) {
      if (!found.has(id) && expression.test(line)) found.set(id, line.trim().slice(0, 240));
    }
  }
  return [...found].map(([skillId, excerpt]) => ({ skillId, excerpt }));
}

const headings: Record<string, string> = {
  'education': 'Education', 'academic background': 'Education',
  'experience': 'Experience', 'work experience': 'Experience', 'professional experience': 'Experience', 'employment': 'Experience',
  'projects': 'Projects', 'personal projects': 'Projects', 'technical projects': 'Projects',
  'skills': 'Skills', 'technical skills': 'Skills', 'technologies': 'Skills',
  'summary': 'Summary', 'professional summary': 'Summary', 'profile': 'Summary',
  'certifications': 'Certifications', 'achievements': 'Achievements', 'awards': 'Achievements',
};

export function analyzeResume(input: ResumeInput): ResumeAnalysis {
  const sections: ResumeAnalysis['sections'] = [];
  let current = { name: 'Unclassified', lines: [] as string[] };
  sections.push(current);
  for (const raw of input.text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const key = line.toLowerCase().replace(/:$/, '');
    const heading = Object.prototype.hasOwnProperty.call(headings, key) ? headings[key] : undefined;
    if (heading) {
      current = { name: heading, lines: [] };
      sections.push(current);
    } else current.lines.push(line);
  }
  const get = (...names: string[]) => sections.filter(section => names.includes(section.name)).flatMap(section => section.lines);
  const experience = get('Experience'), education = get('Education'), projects = get('Projects', 'Achievements');
  // Ignore personal/contact header and target role in the skill evidence and rubric.
  const evidence = get('Experience', 'Projects', 'Skills', 'Certifications', 'Achievements', 'Education');
  const mentions = skillMentions(evidence.join('\n'));
  const achievementText = [...experience, ...projects];
  const active = achievementText.some(line => /\b(built|created|implemented|developed|designed|tested|improved|automated|analyzed|analysed|deployed|maintained)\b/i.test(line));
  const concrete = achievementText.some(line => /\b\d+(?:\.\d+)?\s*(?:%|(?:ms|seconds|users|records|requests|tests|hours)\b)/i.test(line) || /https:\/\//i.test(line));
  const dates = [...new Set([...education, ...experience].join('\n').match(/\b(?:19|20)\d{2}\b|\bPresent\b/gi) ?? [])];
  const parsed = input.text.replace(/\s/g, '').length >= 100 && !input.text.includes('\ufffd');
  const quality = [
    { name: 'Readable extracted text', points: parsed ? 25 : 0, maximum: 25, suggestion: 'Inspect extraction order and missing text; use a selectable-text document.' },
    { name: 'Recognizable section structure', points: Math.min(25, new Set(sections.filter(s => s.name !== 'Unclassified' && s.lines.length).map(s => s.name)).size * 5), maximum: 25, suggestion: 'Use clear conventional headings for sections relevant to your background.' },
    { name: 'Concrete work descriptions', points: achievementText.length ? (active ? 25 : 15) : 0, maximum: 25, suggestion: 'Describe what you actually built, tested or contributed, including your own role.' },
    { name: 'Specific supporting details', points: concrete ? 25 : 0, maximum: 25, suggestion: 'Include truthful, supportable results, measurements or project links where available.' },
  ];
  return {
    rubricVersion: resumeRubric, sections: sections.filter(s => s.lines.length), skills: mentions,
    education, experience, projects, dates, quality, score: quality.reduce((sum, row) => sum + row.points, 0),
    target: input.targetSkills.map(skillId => ({ skillId, mentioned: mentions.some(m => m.skillId === skillId) })),
    parseability: parsed ? 'Text was extracted. Confirm reading order and completeness; compatibility with other parsers is unknown.' : 'Text extraction appears limited. Correct missing content or use a text-based file.',
  };
}
