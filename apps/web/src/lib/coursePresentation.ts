/** Learner-facing names for known reviewed/preserved versions. Manifest identities are unchanged. */
const programmePresentation: Record<string, {title:string;description:string}> = {
  'foundation-native-1.0.0': {title:'Independent Engineer: Full Curriculum',description:'Explore programming, systems thinking and engineering problem-solving.'},
  'foundation-slice-1.0.0': {title:'Independent Engineer: Foundations',description:'Practise programming logic, tracing and explaining solutions.'},
  'sql-pilot-1.0.0': {title:'SQL Foundations',description:'Read, filter and join tables using SQL.'},
  'sql-practice-1.1.0': {title:'SQL: Practice & Transfer',description:'Write SQL queries, explain your approach and solve fresh problems.'},
  'career-practice-1.0.0': {title:'Career Practice & Developer Labs',description:'Practise reasoning skills and use common developer tools.'},
  'python-full-stack-1.0.0': {title:'Python Full Stack & AI',description:'Build a Flask and SQLite application with optional, bounded AI.'},
  'engineering-career-1.0.0': {title:'Engineering & Career Practice',description:'Practise code changes, incident diagnosis and project defense.'},
};
export function coursePresentation(course:{title:string;summary?:string;version:string}) {
  return programmePresentation[course.version]??{title:course.title,description:course.summary??''};
}
export const courseCount=(count:number,noun:string)=>`${count} ${noun}${count===1?'':'s'}`;
